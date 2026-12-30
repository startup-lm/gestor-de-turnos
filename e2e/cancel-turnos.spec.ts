import { test, expect } from "@playwright/test";

test.describe("Pantalla de cancelación de turnos online", () => {
  test("debe cargar la vista de cancelación y validar turno inexistente sin crash", async ({ page }) => {
    await page.goto("/turnos/cancelar");
    await expect(page.getByRole("heading", { name: "Cancelar turno" })).toBeVisible();

    const idInput = page.locator("#cancel-appointment-id");
    const phoneInput = page.locator("#cancel-phone");
    const searchBtn = page.getByRole("button", { name: "Buscar mi turno" });

    await idInput.fill("9999999");
    await phoneInput.fill("1122334455");
    await searchBtn.click();

    await expect(page.getByText("No encontramos un turno activo con ese número y teléfono")).toBeVisible({ timeout: 10000 });
  });
});
