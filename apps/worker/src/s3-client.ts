import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// Local copy of the S3 wiring used by apps/api. Keeps the worker
// self-contained — no Nest container imports.

export function makeS3() {
  const endpoint = process.env.S3_ENDPOINT || undefined;
  const client = new S3Client({
    region: process.env.S3_REGION || "ap-south-1",
    endpoint,
    forcePathStyle: !!endpoint,
    credentials: process.env.S3_ACCESS_KEY ? {
      accessKeyId: process.env.S3_ACCESS_KEY!,
      secretAccessKey: process.env.S3_SECRET_KEY!,
    } : undefined,
  });
  return {
    bucket: process.env.S3_BUCKET_MTC || "jazzu-mtc",
    async putPdf(key: string, body: Buffer) {
      await client.send(new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_MTC || "jazzu-mtc",
        Key: key, Body: body, ContentType: "application/pdf",
      }));
    },
  };
}
