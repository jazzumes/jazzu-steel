import { Global, Module } from "@nestjs/common";
import { NumberAllocator } from "./number-allocator.service.js";

@Global()
@Module({
  providers: [NumberAllocator],
  exports: [NumberAllocator],
})
export class CommonModule {}
