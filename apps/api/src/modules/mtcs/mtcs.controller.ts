import { Controller, Get, HttpCode, Param, Post, Query, Redirect, Body } from "@nestjs/common";
import { generateMtcSchema } from "@jazzu/shared";
import { MtcsService } from "./mtcs.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("mtcs")
export class MtcsController {
  constructor(private readonly mtcs: MtcsService) {}

  @Post("generate")
  @HttpCode(202)
  @Roles("qa_head", "dispatch")     // dispatch can issue MTC for outbound; qa_head signs
  generate(@Body(new ZodValidationPipe(generateMtcSchema)) body: unknown) {
    return this.mtcs.generate(body as Parameters<MtcsService["generate"]>[0]);
  }

  @Get()
  list(
    @Query("plant") plant?: string,
    @Query("status") status?: string,
    @Query("take") take?: string,
  ) {
    return this.mtcs.list({ plant, status, take: take ? Number(take) : undefined });
  }

  @Get(":mtcNo")
  get(@Param("mtcNo") mtcNo: string) {
    return this.mtcs.getOrFail(mtcNo);
  }

  // 302 to a pre-signed S3 URL. Signed URL expires in 5 min.
  @Get(":mtcNo/pdf")
  @Redirect()
  async pdf(@Param("mtcNo") mtcNo: string) {
    const url = await this.mtcs.signedPdfUrl(mtcNo);
    return { url, statusCode: 302 };
  }
}
