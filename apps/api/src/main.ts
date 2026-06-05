import "reflect-metadata";
import "./otel.js";                      // must be first — installs SDK hooks
import { NestFactory, Reflector } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { JazzuDomainExceptionFilter } from "./errors/domain-exception.filter.js";
import { RolesGuard } from "./auth/roles.guard.js";

// Express's JSON serializer can't handle BigInt (Prisma returns these for
// columns like AuditLog.id, HeatCharge.id, etc.). Stringify them as JSON
// strings — clients already treat IDs as opaque tokens.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(BigInt.prototype as any).toJSON = function () { return this.toString(); };

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ["log", "warn", "error"] });
  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new JazzuDomainExceptionFilter());
  app.useGlobalGuards(new RolesGuard(app.get(Reflector)));
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`Jazzu API (M5) listening on http://localhost:${port}/api/v1/healthz`);
}

bootstrap();
