import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ME, mockApi, renderApp, unauthenticated } from "./render-app";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("protected routes", () => {
  it("sends a logged-out visitor from the dashboard to the login page", async () => {
    mockApi({ "GET /api/me": unauthenticated });
    const router = renderApp("/findings");
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("shows the dashboard shell with the restaurant and user when logged in", async () => {
    mockApi({ "GET /api/me": () => Response.json(DEMO_ME) });
    renderApp("/findings");
    expect(await screen.findByRole("heading", { name: "Findings" })).toBeTruthy();
    expect(screen.getByText("Dhaka Burger House")).toBeTruthy();
    expect(screen.getByText("demo@readback.local")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
  });
});

describe("API unreachable", () => {
  it("shows the error and recovers with Try again", async () => {
    let apiUp = false;
    mockApi({
      "GET /api/me": () => (apiUp ? Response.json(DEMO_ME) : new Response("", { status: 502 })),
    });
    renderApp("/findings");
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the Readback API");

    apiUp = true;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Findings" })).toBeTruthy();
  });
});

describe("login page", () => {
  it("shows field errors and does not call the API for invalid input", async () => {
    const fetchMock = mockApi({ "GET /api/me": unauthenticated });
    renderApp("/login");
    await userEvent.click(await screen.findByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Invalid email address")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/auth/login", expect.anything());
  });

  it("logs in with a normalised email and lands on the dashboard", async () => {
    // Like the real server: /api/me answers "logged out" until login sets the session.
    let loggedIn = false;
    const fetchMock = mockApi({
      "GET /api/me": () => (loggedIn ? Response.json(DEMO_ME) : unauthenticated()),
      "POST /api/auth/login": () => {
        loggedIn = true;
        return Response.json(DEMO_ME);
      },
    });
    const router = renderApp("/login");

    await userEvent.type(await screen.findByLabelText("Email"), " Demo@Readback.Local ");
    await userEvent.type(screen.getByLabelText("Password"), "correct horse battery");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Findings" })).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe("/findings"));
    const loginCall = fetchMock.mock.calls.find(([url]) => url === "/api/auth/login");
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
      email: "demo@readback.local",
      password: "correct horse battery",
    });
  });

  it("shows the API's message when the credentials are wrong", async () => {
    mockApi({
      "GET /api/me": unauthenticated,
      "POST /api/auth/login": () =>
        Response.json(
          { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } },
          { status: 401 },
        ),
    });
    renderApp("/login");
    await userEvent.type(await screen.findByLabelText("Email"), "demo@readback.local");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Email or password is incorrect");
  });
});

describe("password eye button and placeholders", () => {
  it("shows and hides the password without submitting the form", async () => {
    const fetchMock = mockApi({ "GET /api/me": unauthenticated });
    renderApp("/login");
    const password = (await screen.findByLabelText("Password")) as HTMLInputElement;
    await userEvent.type(password, "secret123");
    expect(password.type).toBe("password");

    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password.type).toBe("text");
    expect(password.value).toBe("secret123");

    await userEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password.type).toBe("password");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/auth/login", expect.anything());
  });

  it("gives every field a placeholder", async () => {
    mockApi({ "GET /api/me": unauthenticated });
    renderApp("/register");
    expect(await screen.findByPlaceholderText("e.g. Harbor Street Grill")).toBeTruthy();
    expect(screen.getByPlaceholderText("you@restaurant.com")).toBeTruthy();
    expect(screen.getByPlaceholderText("At least 8 characters")).toBeTruthy();
  });
});

describe("register and logout", () => {
  it("register page validates the restaurant name and password length", async () => {
    mockApi({ "GET /api/me": unauthenticated });
    renderApp("/register");
    await userEvent.type(await screen.findByLabelText("Email"), "new@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), "short");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("is required")).toBeTruthy();
    expect(screen.getByText("must be at least 8 characters")).toBeTruthy();
  });

  it("logging out calls the API and returns to the login page", async () => {
    // Like the real server: after logout, /api/me answers "logged out".
    let loggedIn = true;
    const fetchMock = mockApi({
      "GET /api/me": () => (loggedIn ? Response.json(DEMO_ME) : unauthenticated()),
      "POST /api/auth/logout": () => {
        loggedIn = false;
        return new Response(null, { status: 204 });
      },
    });
    const router = renderApp("/findings");
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/logout", expect.objectContaining({ method: "POST" }));
  });
});
