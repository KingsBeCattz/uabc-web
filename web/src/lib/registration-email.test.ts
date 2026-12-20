import { describe, expect, it } from "vitest";
import {
  registrationEmailDomain,
  registrationEmailError,
  registrationEmailFromLocal,
  sanitizeRegistrationLocal,
} from "./registration-email";

describe("registration email validation", () => {
  it("only accepts institutional @uabc.edu.mx addresses", () => {
    expect(registrationEmailError(" Estudiante@uabc.edu.mx ")).toBeNull();
    expect(registrationEmailError("persona.nombre@uabc.edu.mx")).toBeNull();
    expect(registrationEmailError("persona@gmail.com")).toBeTruthy();
    expect(registrationEmailError("persona@example.com")).toBeTruthy();
  });

  it("rejects empty or invalid mailbox names", () => {
    expect(registrationEmailError("@uabc.edu.mx")).toBeTruthy();
    expect(registrationEmailError(".persona@uabc.edu.mx")).toBeTruthy();
    expect(registrationEmailError("persona..x@uabc.edu.mx")).toBeTruthy();
  });

  it("builds and sanitizes the fixed domain address", () => {
    expect(registrationEmailFromLocal(" Diane.N ")).toBe(`diane.n@${registrationEmailDomain}`);
    expect(sanitizeRegistrationLocal("diane.n@uabc.edu.mx")).toBe("diane.n");
    expect(sanitizeRegistrationLocal("hola!!!")).toBe("hola");
  });
});
