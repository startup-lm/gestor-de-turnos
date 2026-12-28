/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "@/app/api/clients/route";
import * as auth from "@/lib/api/auth";
import { supabaseAdmin } from "@/lib/supabase/supabaseAdmin";

const ADMIN = { user: {}, barber: { id: 1, role: "admin" } } as any;

vi.mock("@/lib/api/auth", () => ({
  requireBarberOrAdmin: vi.fn(),
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/supabase/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

/** Mockea la tabla clients y captura lo que se guarda. */
function mockClients(existing: Record<string, unknown> | null) {
  const single = vi.fn().mockResolvedValue({ data: { id: 5 }, error: null });
  const insert = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single }) });
  const update = vi.fn().mockReturnValue({
    eq: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single }) }),
  });
  vi.mocked(supabaseAdmin.from).mockReturnValue({
    select: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
    insert,
    update,
  } as any);
  return { insert, update };
}

const post = () =>
  POST(
    new Request("http://localhost:3000/api/clients", {
      method: "POST",
      body: JSON.stringify({ name: "Carla", phone: "+5491155555555" }),
    })
  );

describe("POST /api/clients - fecha de la última visita", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(auth.requireBarberOrAdmin).mockResolvedValue(ADMIN);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each([
    ["20:30", "2026-12-28T23:30:00Z"],
    ["21:30", "2026-12-29T00:30:00Z"],
  ])("a las %s del 28/12 en Argentina", (_, instant) => {
    beforeEach(() => {
      vi.setSystemTime(new Date(instant));
    });

    it("un cliente nuevo queda con el 28", async () => {
      const { insert } = mockClients(null);
      expect((await post()).status).toBe(200);
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({ last_visit_date: "2026-12-28" }));
    });

    it("un cliente existente queda con el 28", async () => {
      const { update } = mockClients({ id: 5, name: "Carla", phone: "+5491155555555" });
      expect((await post()).status).toBe(200);
      expect(update).toHaveBeenCalledWith(expect.objectContaining({ last_visit_date: "2026-12-28" }));
    });
  });
});
