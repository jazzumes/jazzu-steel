import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class SpectroRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Persist a reading + its element rows atomically. Returns the reading.
   * Caller is responsible for evaluating R4 (status + verdict) before
   * calling this method.
   */
  createReadingWithElements(
    reading: Prisma.SpectroReadingUncheckedCreateInput,
    elements: Array<Omit<Prisma.SpectroElementUncheckedCreateInput, "readingId">>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.spectroReading.create({ data: reading });
      if (elements.length > 0) {
        await tx.spectroElement.createMany({
          data: elements.map((e) => ({ ...e, readingId: r.id })),
        });
      }
      return tx.spectroReading.findUniqueOrThrow({
        where: { id: r.id },
        include: { elements: { orderBy: { element: "asc" } } },
      });
    });
  }

  byHeat(heatNo: string) {
    return this.prisma.spectroReading.findMany({
      where: { heatNo },
      orderBy: { sampledAt: "desc" },
      include: { elements: { orderBy: { element: "asc" } } },
    });
  }

  recentByPlant(plantCode: string, take: number) {
    // Recent readings, joined to heat to scope by plant. We use the heat
    // relation rather than denormalising plant onto readings.
    return this.prisma.spectroReading.findMany({
      where: { heat: { plantCode } },
      orderBy: { sampledAt: "desc" },
      take,
      include: {
        elements: { orderBy: { element: "asc" } },
        heat: { select: { heatNo: true, plantCode: true, furnaceId: true, gradeTarget: true } },
      },
    });
  }
}
