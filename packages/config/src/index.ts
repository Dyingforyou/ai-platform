import { z } from "zod";
export const nodeEnvironmentSchema = z.enum(["development", "test", "production"]);
