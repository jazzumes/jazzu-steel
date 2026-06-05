import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { PrismaClient } from "@jazzu/db";

// Single Prisma instance per Nest process. Repositories depend on this;
// services NEVER inject PrismaService directly (prompt.md §4 repository
// pattern — services talk to repos, repos talk to Prisma).

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
