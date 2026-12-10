import { createServiceClient } from "../../supabase/service";
import { createSupabaseRepository } from "./repository";

/** Server entry point. Uses the service role and still checks the acting member's role. */
export function createServerRepository() {
  return createSupabaseRepository(createServiceClient());
}
