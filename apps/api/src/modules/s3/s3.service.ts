import { Injectable, Logger } from "@nestjs/common";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Wraps AWS SDK v3. Configured for MinIO locally (path-style + custom
// endpoint) and AWS S3 in staging/prod (defaults). Both buckets exist in
// the local docker stack: jazzu-mtc and jazzu-oes.
//
// In Docker we need TWO endpoints:
//   - S3_ENDPOINT         → internal (minio:9000) for putObject from the api container
//   - S3_PUBLIC_ENDPOINT  → external (localhost:9000) baked into pre-signed URLs so
//                           the browser can reach the bucket. Falls back to S3_ENDPOINT
//                           (fine for AWS, which is reachable from both sides).

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly signClient: S3Client;
  private readonly log = new Logger("S3");
  readonly mtcBucket: string;
  readonly oesBucket: string;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT || undefined;
    const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT || endpoint;
    const credentials = process.env.S3_ACCESS_KEY ? {
      accessKeyId: process.env.S3_ACCESS_KEY!,
      secretAccessKey: process.env.S3_SECRET_KEY!,
    } : undefined;

    this.client = new S3Client({
      region: process.env.S3_REGION || "ap-south-1",
      endpoint,
      forcePathStyle: !!endpoint,
      credentials,
    });
    // Separate client for signing so pre-signed URLs carry the public host.
    this.signClient = new S3Client({
      region: process.env.S3_REGION || "ap-south-1",
      endpoint: publicEndpoint,
      forcePathStyle: !!publicEndpoint,
      credentials,
    });
    this.mtcBucket = process.env.S3_BUCKET_MTC || "jazzu-mtc";
    this.oesBucket = process.env.S3_BUCKET_OES || "jazzu-oes";
  }

  async putObject(bucket: string, key: string, body: Buffer | Uint8Array, contentType: string): Promise<void> {
    await this.client.send(new PutObjectCommand({
      Bucket: bucket, Key: key, Body: body, ContentType: contentType,
    }));
    this.log.log(`uploaded s3://${bucket}/${key} (${body.length} bytes)`);
  }

  /** Pre-signed GET URL with default 5-minute expiry. Uses S3_PUBLIC_ENDPOINT if set. */
  async signedGetUrl(bucket: string, key: string, expiresInSec = 300): Promise<string> {
    return getSignedUrl(this.signClient, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: expiresInSec });
  }
}
