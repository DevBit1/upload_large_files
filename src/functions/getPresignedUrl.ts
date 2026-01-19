import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "../utils/s3Client";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { APIGatewayEvent } from "aws-lambda";

export const handler = async (event: APIGatewayEvent): Promise<any> => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ message: "Request body is missing" }),
      };
    }

    const { fileName, category } = JSON.parse(event.body);

    if (
      !fileName ||
      typeof fileName !== "string" ||
      !category ||
      typeof category !== "string"
    ) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          message: "Invalid or missing 'fileName' or 'category'",
        }),
      };
    }

    const key = `${category}/${fileName}`;

    const command = new PutObjectCommand({
      Bucket: process.env.BUCKET_NAME,
      Key: key,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

    return {
      statusCode: 200,
      body: JSON.stringify({
        url,
      }),
    };
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ message: "Internal Server Error" }),
    };
  }
};
