import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const photo = resolve("public/dresses/dress1.png");
const customGarmentPhoto = resolve("public/dresses/dress2.png");
const resultImage = `data:image/png;base64,${readFileSync(photo).toString("base64")}`;

async function signIn(page: Page, next = "/tryon") {
  await page.goto(`/loginsignup?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email address").fill("portfolio@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("glamfit-test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${next}$`));
}

test("home loads immediately and fits the viewport", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Your style.",
  );
  await expect(
    page.getByRole("link", { name: "Find your next look" }),
  ).toBeVisible();
  const menu = page.getByRole("button", { name: "Open navigation" });
  if ((page.viewportSize()?.width || 0) <= 680) {
    await menu.click();
    await expect(
      page
        .getByRole("navigation", { name: "Main navigation" })
        .getByRole("link", { name: "The studios" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close navigation" }).click();
  } else {
    await expect(menu).toBeHidden();
  }
  await page.screenshot({
    path: testInfo.outputPath("home.png"),
    fullPage: true,
  });
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
    elements: [...document.querySelectorAll("body *")]
      .filter(
        (element) =>
          element.getBoundingClientRect().right > window.innerWidth + 1,
      )
      .map((element) => element.className)
      .filter((value) => typeof value === "string"),
  }));
  expect(overflow.width, JSON.stringify(overflow)).toBeLessThanOrEqual(
    overflow.viewport,
  );
  expect(errors).toEqual([]);
});

test("studios and inference endpoints require an account", async ({
  page,
  request,
}) => {
  for (const path of ["/select", "/tryon", "/clothes", "/looks"]) {
    await page.goto(path);
    await expect(page).toHaveURL(
      new RegExp(`/loginsignup\\?next=${encodeURIComponent(path)}`),
    );
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
  }
  for (const route of ["makeup", "clothes"])
    expect((await request.post(`/api/${route}`)).status()).toBe(401);
});

test("sign-in errors are recoverable and password mismatch is caught locally", async ({
  page,
}) => {
  await page.goto("/loginsignup");
  await page.getByLabel("Email address").fill("portfolio@example.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Invalid login credentials",
  );
  await page
    .getByRole("link", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Your name").fill("Portfolio");
  await page.getByLabel("Email address").fill("portfolio@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("glamfit-test-password");
  await page.getByLabel("Confirm password").fill("different-password");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "passwords don’t match",
  );
});

test("makeup flows from photo to multi-layer styling, split comparison, and lookbook lifecycle", async ({
  page,
}, testInfo) => {
  await signIn(page);
  await expect(
    page.getByRole("button", { name: "2 Your style" }),
  ).toBeDisabled();
  await page.getByLabel("Upload your photo").setInputFiles(photo);
  await expect(
    page.getByRole("heading", { name: "A shade of your personality." }),
  ).toBeVisible();

  await page.route("**/api/makeup", (route) =>
    route.fulfill({ json: { success: true, result_image: resultImage } }),
  );
  await page.getByRole("button", { name: "Generate my look" }).click();
  await expect(
    page.getByRole("heading", { name: "Crimson lipstick" }),
  ).toBeVisible();

  // Before, Split slider, and After modes
  await page.getByRole("button", { name: "Before", exact: true }).click();
  await expect(
    page.getByAltText("Your original photo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Split", exact: true }).click();
  const slider = page.getByRole("slider", {
    name: "Before and after split position",
  });
  await expect(slider).toBeVisible();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "55");
  await page.getByRole("button", { name: "After", exact: true }).click();
  await expect(
    page.getByAltText("Generated look: Crimson lipstick"),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("studio-result.png"),
    fullPage: true,
  });

  // Save to cloud lookbook, visit /looks, filter, and confirm-delete
  await page.getByRole("button", { name: "Save to my looks" }).click();
  await expect(page.getByText("Your look is saved.")).toBeVisible();
  await page.getByRole("link", { name: /Open my lookbook/ }).click();
  await expect(page).toHaveURL(/\/looks$/);
  const card = page
    .locator("article.look-card")
    .filter({ hasText: "Crimson lipstick" })
    .first();
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: "Try in studio" })).toBeVisible();

  // Filter by Wardrobe -> should not show makeup look, then back to Makeup
  await page
    .getByRole("navigation", { name: "Filter saved looks" })
    .getByRole("link", { name: "Makeup", exact: true })
    .click();
  await expect(page).toHaveURL(/\/looks\?kind=makeup/);
  await expect(card).toBeVisible();

  // Two-step delete confirmation
  await card.getByRole("button", { name: /Delete Crimson lipstick/i }).click();
  await expect(card.getByText("Delete permanently?")).toBeVisible();
  await card.getByRole("button", { name: "Cancel" }).click();
  await expect(card.getByText("Delete permanently?")).toBeHidden();
  await card.getByRole("button", { name: /Delete Crimson lipstick/i }).click();
  await card.getByRole("button", { name: "Confirm delete" }).click();
  await expect(card).toBeHidden();

  // Return to studio and verify preset & multi-layer stacking invalidates step 3
  await page.goto("/tryon");
  await page.getByLabel("Upload your photo").setInputFiles(photo);
  await page.getByRole("button", { name: "Classic Red" }).click();
  await expect(page.getByLabel("Active makeup layers")).toBeVisible();
  await page.getByRole("button", { name: "Blush", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "3 Your look" }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test(
  "dev starts the makeup service and renders a layered portrait",
  { tag: "@local-makeup" },
  async ({ page }, testInfo) => {
    await signIn(page);
    await page
      .getByLabel("Upload your photo")
      .setInputFiles(resolve("public/editorial/beauty-detail.webp"));
    await page.getByRole("button", { name: "Classic Red" }).click();
    for (const name of ["Berry", "Eyeshadow", "Foundation"]) {
      await page.getByRole("button", { name, exact: true }).click();
    }

    const preview = page.waitForResponse("**/api/makeup");
    await page.getByRole("button", { name: "Generate my look" }).click();
    expect((await preview).status()).toBe(200);
    await expect(
      page.getByAltText("Generated look: 4-layer makeup look"),
    ).toBeVisible();

    // Berry lipstick adds blue to the lower lip in this bundled portrait.
    const [before, after] = await page
      .locator(".comparison-layer img")
      .evaluateAll(async (images) => {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d")!;
        return Promise.all(
          images.map(async (element) => {
            const image = element as HTMLImageElement;
            await image.decode();
            context.drawImage(image, 388, 497, 82, 25, 0, 0, 82, 25);
            const pixels = context.getImageData(0, 0, 82, 25).data;
            let blue = 0;
            for (let i = 2; i < pixels.length; i += 4) blue += pixels[i];
            return blue / (pixels.length / 4);
          }),
        );
      });
    expect(after - before).toBeGreaterThan(30);
    await page.screenshot({
      path: testInfo.outputPath("local-makeup.png"),
      fullPage: true,
    });
  },
);

test("wardrobe supports catalog + custom garments, retries, and variations", async ({
  page,
}) => {
  await signIn(page, "/clothes");
  await page.getByLabel("Upload your photo").setInputFiles(photo);
  await expect(
    page.getByRole("button", { name: "Generate my look" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Hoodie", exact: true }).click();
  await page.route("**/api/clothes", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "The wardrobe model is busy. Please retry." },
    }),
  );
  await page.getByRole("button", { name: "Generate my look" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "wardrobe model is busy",
  );
  await page.getByRole("button", { name: "Back to my choices" }).click();
  await expect(
    page.getByRole("button", { name: "Hoodie", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByAltText("Your photo, ready to style")).toBeVisible();
  await page.unroute("**/api/clothes");
  await page.route("**/api/clothes", (route) =>
    route.fulfill({ json: { success: true, result_image: resultImage } }),
  );
  await page.getByRole("button", { name: "Generate my look" }).click();
  await expect(
    page.getByRole("heading", { name: "Hoodie", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "New variation" }),
  ).toBeVisible();

  // Custom garment upload path
  await page.getByRole("button", { name: "Try another style" }).click();
  await page
    .getByLabel("Upload a custom garment image")
    .setInputFiles(customGarmentPhoto);
  await expect(page.getByAltText("Your uploaded garment")).toBeVisible();
  await page.getByRole("button", { name: "Generate my look" }).click();
  await expect(page.getByRole("heading", { name: /dress2/i })).toBeVisible();
});

test("invalid uploads are explained and cancelled work cannot replace the editor", async ({
  page,
}) => {
  await signIn(page);
  await page.getByLabel("Upload your photo").setInputFiles({
    name: "not-an-image.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("text"),
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "JPG, PNG, or WebP",
  );
  await page.getByLabel("Upload your photo").setInputFiles(photo);
  const deferred = { resolve: () => {} };
  await page.route("**/api/makeup", async (route) => {
    await new Promise<void>((resolve) => {
      deferred.resolve = resolve;
    });
    await route
      .fulfill({ json: { success: true, result_image: resultImage } })
      .catch(() => {});
  });
  await page.getByRole("button", { name: "Generate my look" }).click();
  await expect(
    page.getByRole("heading", { name: "Bringing your look to life." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel and edit" }).click();
  deferred.resolve();
  await expect(
    page.getByRole("heading", { name: "A shade of your personality." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "3 Your look" }),
  ).toBeDisabled();
});
