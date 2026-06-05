import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class GradeSpecsRepository {
  constructor(private readonly prisma: PrismaService) {}
  findAll() {
    return this.prisma.gradeSpec.findMany({ orderBy: [{ grade: "asc" }, { element: "asc" }] });
  }
}
