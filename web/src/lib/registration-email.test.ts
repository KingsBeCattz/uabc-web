import { describe, expect, it } from "vitest";
import { registrationEmailError } from "./registration-email";

describe("registration email validation", () => {
  it("accepts ordinary personal and university addresses", () => {
    expect(registrationEmailError(" Estudiante@uabc.edu.mx ")).toBeNull();
    expect(registrationEmailError("persona@gmail.com")).toBeNull();
  });

  it("blocks reserved and malformed domains before sending", () => {
    expect(registrationEmailError("persona@example.com")).toBeTruthy();
    expect(registrationEmailError("persona@fake.invalid")).toBeTruthy();
    expect(registrationEmailError("persona@-mail.com")).toBeTruthy();
    expect(registrationEmailError("persona@mail..com")).toBeTruthy();
  });
});
