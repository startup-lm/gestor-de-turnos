import { describe, it, expect, vi, beforeEach } from "vitest";
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { usePathname } from "next/navigation";
import WhatsappIcon from "@/components/buttons/WhatsappIcon";

vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ role: "guest" }) }));
vi.mock("@/lib/context/BusinessContext", () => ({
  useBusinessContext: () => ({ businessSettings: { phone: "+5491123456789" } }),
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

describe("WhatsappIcon", () => {
  it("el HTML del servidor para /index incluye el botón", () => {
    vi.mocked(usePathname).mockReturnValue("/index");
    expect(renderToString(<WhatsappIcon />)).toContain("btn-whatsapp-floating");
  });

  it("hidrata en / el HTML generado en /index sin errores recuperables", async () => {
    vi.mocked(usePathname).mockReturnValue("/index");
    const container = document.createElement("div");
    container.innerHTML = renderToString(<WhatsappIcon />);
    document.body.appendChild(container);

    vi.mocked(usePathname).mockReturnValue("/");
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(container, <WhatsappIcon />, { onRecoverableError }));

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.querySelector("#btn-whatsapp-floating")).not.toBeNull();
    act(() => root.unmount());
    container.remove();
  });

  it("no se dibuja en /admin", () => {
    vi.mocked(usePathname).mockReturnValue("/admin");
    expect(renderToString(<WhatsappIcon />)).not.toContain("btn-whatsapp-floating");
  });
});
