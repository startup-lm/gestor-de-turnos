import { test, expect, type Page, type Locator } from "@playwright/test";

/**
 * Reserva como invitado hasta abrir el panel; nunca confirma la reserva.
 * Necesita al menos un servicio y un barbero activo.
 */

const calendar = (page: Page) => page.getByTestId("turno-calendar");
const view = (page: Page) => page.getByTestId("turno-view");
const freeSlots = (page: Page) => calendar(page).locator(".rbc-day-slot .calendar-slot--clickable");
const dateTitle = (page: Page) => calendar(page).locator('button[aria-label="Semana anterior"] + span');
const heading = (page: Page) => page.getByRole("heading", { name: "Confirmá tu turno" });
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

async function goToCalendar(page: Page) {
  await page.goto("/turnos");
  await page.getByRole("button", { name: /Elegir/ }).first().click();
  await page.locator('[role="button"][aria-pressed]:not(:has-text("Elegir"))').first().click();
  await expect(calendar(page).locator(".rbc-day-slot").first()).toBeVisible();

  for (let i = 0; i < 5; i++) {
    const found = await freeSlots(page)
      .first()
      .waitFor({ state: "attached", timeout: 3000 })
      .then(() => true, () => false);
    if (found) break;
    await page.getByRole("button", { name: "Semana siguiente" }).click();
  }
  await expect(freeSlots(page).first()).toBeAttached();
}

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

async function tap(page: Page, point: { x: number; y: number }, duration: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForTimeout(duration);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function centerFirstFreeSlot(page: Page) {
  const slot = freeSlots(page).first();
  await slot.evaluate((el) => el.scrollIntoView({ block: "center" }));
  return center(slot);
}

/** Primer horario libre que ya está a la vista y sin nada encima, sin desplazar la página. */
async function visibleFreeSlot(page: Page) {
  const find = () =>
    freeSlots(page).evaluateAll((slots) => {
      for (const slot of slots) {
        const box = slot.getBoundingClientRect();
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        if (box.top < 0 || box.bottom > window.innerHeight) continue;
        // La capa de turnos cubre toda la columna: alcanza con caer en la misma columna y fuera de un turno
        const hit = document.elementFromPoint(x, y);
        if (hit && hit.closest(".rbc-day-slot") === slot.closest(".rbc-day-slot") && !hit.closest(".rbc-event")) {
          return { x, y };
        }
      }
      return null;
    });
  await expect.poll(find).not.toBeNull();
  return (await find())!;
}

async function navbarHeight(page: Page) {
  const box = await page.locator("header.navbar").boundingBox();
  expect(box).not.toBeNull();
  return box!.height;
}

async function expectInsideScreen(page: Page, locator: Locator) {
  const top = await navbarHeight(page);
  const bottom = page.viewportSize()!.height;
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      return box !== null && box.y >= top && box.y + box.height <= bottom;
    })
    .toBe(true);
}

async function expectBookingViewAndBack(page: Page, duration: number) {
  const point = await centerFirstFreeSlot(page);
  const before = await scrollY(page);
  const title = await dateTitle(page).innerText();
  const overlays = await page.locator(".fixed.inset-0").count();

  await tap(page, point, duration);

  await expect(view(page)).toBeVisible();
  await expect(calendar(page)).toBeHidden();
  const back = view(page).getByRole("button", { name: "Volver" });
  await expectInsideScreen(page, back);
  await expectInsideScreen(page, heading(page));
  await expect(page.locator(".fixed.inset-0")).toHaveCount(overlays);
  const hasFixed = await view(page).evaluate((root) => {
    for (let el: Element | null = root; el; el = el.parentElement) {
      if (getComputedStyle(el).position === "fixed") return true;
    }
    return false;
  });
  expect(hasFixed).toBe(false);

  // El click que sigue al toque no tiene que cerrar la vista
  await page.waitForTimeout(500);
  await expect(view(page)).toBeVisible();

  await back.tap();

  await expect(view(page)).toHaveCount(0);
  await expect(calendar(page)).toBeVisible();
  await expect(dateTitle(page)).toHaveText(title);
  await expect.poll(async () => Math.abs((await scrollY(page)) - before)).toBeLessThanOrEqual(2);
}

async function expectNoHorizontalOverflow(page: Page) {
  const width = page.viewportSize()!.width;
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width);
}

test.use({ hasTouch: true });

test.describe("reservar desde el celular", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const duration of [30, 60, 120]) {
    test(`un toque de ${duration} ms abre la vista de reserva y Volver regresa al mismo lugar`, async ({ page }) => {
      await goToCalendar(page);
      await expectBookingViewAndBack(page, duration);
    });
  }

  test("deslizar el dedo sobre el calendario desplaza la página sin abrir la reserva", async ({ page }) => {
    await goToCalendar(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => scrollY(page)).toBe(0);
    const x = 187;
    const startY = 700;
    const overCalendar = await page.evaluate(
      ([px, py]) => !!document.elementFromPoint(px, py)?.closest('[data-testid="turno-calendar"]'),
      [x, startY]
    );
    expect(overCalendar).toBe(true);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: startY }] });
    for (let moved = 30; moved <= 300; moved += 30) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: startY - moved }] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect.poll(() => scrollY(page)).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(view(page)).toHaveCount(0);
  });
});

test.describe("reservar desde una tablet", () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test("tocar un horario abre la vista de reserva y Volver regresa a la semana", async ({ page }) => {
    await goToCalendar(page);
    await expect(calendar(page).locator(".rbc-day-slot")).toHaveCount(7);
    await expectBookingViewAndBack(page, 60);
    await expect(calendar(page).locator(".rbc-day-slot")).toHaveCount(7);
  });
});

test.describe("reservar desde la computadora", () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false });

  test("con la página desplazada, el encabezado y el botón quedan a la vista", async ({ page }) => {
    await goToCalendar(page);
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(() => scrollY(page)).toBe(600);
    const point = await visibleFreeSlot(page);

    await page.mouse.click(point.x, point.y);

    await expectInsideScreen(page, heading(page));
    await expectInsideScreen(page, page.locator("#btn-reservar-submit"));
    await expect(view(page)).toHaveCount(0);

    // El horario elegido tiene que verse en el resumen, sin nada encima
    const time = calendar(page)
      .locator("xpath=following-sibling::*[1]")
      .getByText(/\d{2}:\d{2} a \d{2}:\d{2} hs/);
    await expect
      .poll(() =>
        time.evaluate((el) => {
          const box = el.getBoundingClientRect();
          // Fuera de la pantalla elementFromPoint devuelve null
          return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
        })
      )
      .toBe(true);
  });
});

test.describe("sin desborde horizontal con el panel abierto", () => {
  for (const width of [320, 375, 768]) {
    test(`a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 812 });
      await goToCalendar(page);

      await tap(page, await centerFirstFreeSlot(page), 60);

      await expect(view(page)).toBeVisible();
      await expect(heading(page)).toBeVisible();
      await expectNoHorizontalOverflow(page);
      expect(await view(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    });
  }

  test("a 1280 px", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await goToCalendar(page);

    const point = await centerFirstFreeSlot(page);
    await page.mouse.click(point.x, point.y);

    await expect(heading(page)).toBeVisible();
    const panel = calendar(page).locator("xpath=following-sibling::*[1]");
    await expect.poll(async () => (await panel.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(400);
    await expect
      .poll(async () => {
        const box = await panel.boundingBox();
        return box!.x + box!.width;
      })
      .toBeLessThanOrEqual(1280);
    await expectNoHorizontalOverflow(page);
  });
});
