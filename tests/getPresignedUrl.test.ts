import { handler } from "../src/functions/getPresignedUrl";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";

// Mock the createPresignedPost function
jest.mock("@aws-sdk/s3-presigned-post");

const mockCreatePresignedPost = createPresignedPost as jest.MockedFunction<typeof createPresignedPost>;

describe("Get Presigned URL Handler", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    process.env.BUCKET_NAME = "test-bucket";

    // Default: createPresignedPost succeeds
    mockCreatePresignedPost.mockResolvedValue({
      url: "https://test-bucket.s3.amazonaws.com",
      fields: {
        key: "category/file.pdf",
        bucket: "test-bucket",
        "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
        "X-Amz-Credential": "test-credential",
        "X-Amz-Date": "20240101T000000Z",
        Policy: "test-policy",
        "X-Amz-Signature": "test-signature",
      },
    });
  });

  afterAll(() => {
    delete process.env.BUCKET_NAME;
  });

  test("should generate presigned URL successfully", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(200);
    expect(body.url).toBe("https://test-bucket.s3.amazonaws.com");
    expect(body.fields).toBeDefined();
    expect(body.fields.key).toBe("category/file.pdf");

    // Verify createPresignedPost was called with correct parameters
    expect(mockCreatePresignedPost).toHaveBeenCalledTimes(1);
    expect(mockCreatePresignedPost).toHaveBeenCalledWith(
      expect.anything(), // s3Client
      {
        Bucket: "test-bucket",
        Key: "invoices/document.pdf",
        Expires: 3600,
        Conditions: [["content-length-range", 1048576, 1073741824]],
      }
    );
  });

  test("should handle different file names and categories", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "image.jpg",
        category: "photos",
      }),
    };

    const result = await handler(event as any);

    expect(result.statusCode).toBe(200);
    expect(mockCreatePresignedPost).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        Key: "photos/image.jpg",
      })
    );
  });

  test("should return 400 when body is missing", async () => {
    const event = {
      // No body
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Request body is missing");

    // Should NOT call createPresignedPost
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 400 when fileName is missing", async () => {
    const event = {
      body: JSON.stringify({
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 400 when category is missing", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 400 when fileName is not a string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: 123, // Number instead of string
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 400 when category is not a string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: 123, // Number instead of string
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 400 when fileName is empty string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "",
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 400 when category is empty string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: "",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 400 when fileName is null", async () => {
    const event = {
      body: JSON.stringify({
        fileName: null,
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 400 when category is null", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: null,
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  // ========================================================================
  // ERROR HANDLING
  // ========================================================================

  test("should return 500 when JSON.parse fails", async () => {
    const event = {
      body: "{ invalid json",
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(500);
    expect(body.message).toBe("Internal Server Error");
    expect(mockCreatePresignedPost).not.toHaveBeenCalled();
  });

  test("should return 500 when createPresignedPost fails", async () => {
    mockCreatePresignedPost.mockRejectedValue(new Error("S3 error"));

    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: "invoices",
      }),
    };

    const result = await handler(event as any);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(500);
    expect(body.message).toBe("Internal Server Error");
  });
});