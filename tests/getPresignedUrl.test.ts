import { handler } from "../src/functions/getPresignedUrl";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { APIGatewayEvent } from "aws-lambda";

// Mock the getSignedUrl function
jest.mock("@aws-sdk/s3-request-presigner");

const mockGetSignedUrl = getSignedUrl as jest.MockedFunction<typeof getSignedUrl>;

describe("Get Presigned URL Handler", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    process.env.BUCKET_NAME = "test-bucket";

    // Default: getSignedUrl succeeds
    mockGetSignedUrl.mockResolvedValue("https://test-bucket.s3.amazonaws.com/category/file.pdf?X-Amz-Signature=test");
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

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(200);
    expect(body.url).toBe("https://test-bucket.s3.amazonaws.com/category/file.pdf?X-Amz-Signature=test");

    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);
    const [client, command, options] = mockGetSignedUrl.mock.calls[0];
    
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input.Bucket).toBe("test-bucket");
    expect((command as PutObjectCommand).input.Key).toBe("invoices/document.pdf");
    expect(options).toEqual({ expiresIn: 3600 });
  });

  test("should handle different file names and categories", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "image.jpg",
        category: "photos",
      }),
    };

    const result = await handler(event as APIGatewayEvent);

    expect(result.statusCode).toBe(200);
    
    const command = mockGetSignedUrl.mock.calls[0][1] as PutObjectCommand;
    expect(command.input.Key).toBe("photos/image.jpg");
  });

  test("should return 400 when body is missing", async () => {
    const event = {};

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Request body is missing");
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
  });

  test("should return 400 when fileName is missing", async () => {
    const event = {
      body: JSON.stringify({
        category: "invoices",
      }),
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
  });

  test("should return 400 when category is missing", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
      }),
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
  });

  test("should return 400 when fileName is not a string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: 123,
        category: "invoices",
      }),
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 400 when category is not a string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: 123,
      }),
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 400 when fileName is empty string", async () => {
    const event = {
      body: JSON.stringify({
        fileName: "",
        category: "invoices",
      }),
    };

    const result = await handler(event as APIGatewayEvent);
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

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(400);
    expect(body.message).toBe("Invalid or missing 'fileName' or 'category'");
  });

  test("should return 500 when JSON.parse fails", async () => {
    const event = {
      body: "{ invalid json",
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(500);
    expect(body.message).toBe("Internal Server Error");
    expect(mockGetSignedUrl).not.toHaveBeenCalled();
  });

  test("should return 500 when getSignedUrl fails", async () => {
    mockGetSignedUrl.mockRejectedValue(new Error("S3 error"));

    const event = {
      body: JSON.stringify({
        fileName: "document.pdf",
        category: "invoices",
      }),
    };

    const result = await handler(event as APIGatewayEvent);
    const body = JSON.parse(result.body);

    expect(result.statusCode).toBe(500);
    expect(body.message).toBe("Internal Server Error");
  });
});