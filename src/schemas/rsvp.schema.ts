import { z } from "zod";

const NAME_PATTERN = /^\p{L}[\p{L}\p{M}]*(?:[ '’-]\p{L}[\p{L}\p{M}]*)*$/u;
const MAX_COMPANIONS = 10;

export function normalizeName(name: string): string {
  return name.normalize("NFC").trim().replace(/ +/g, " ");
}

export function canonicalName(name: string): string {
  return normalizeName(name)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/’/g, "'")
    .toLocaleLowerCase("es-AR");
}

export const nameSchema = z
  .string()
  .max(150, "El nombre es demasiado largo.")
  .refine((name) => !/[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(name), {
    message: "El nombre contiene caracteres no permitidos.",
  })
  .transform(normalizeName)
  .pipe(z.string()
    .min(2, "Ingresá un nombre válido.")
    .max(100, "El nombre es demasiado largo.")
    .regex(NAME_PATTERN, "Utilizá únicamente letras, espacios, guiones y apóstrofes."));

export const rsvpSchema = z.strictObject({
  fullName: nameSchema,
  status: z.enum(["confirmed", "declined"]),
  companions: z.array(nameSchema).max(MAX_COMPANIONS, "Superaste el máximo de acompañantes."),
})
  .refine((data) => data.status === "confirmed" || data.companions.length === 0, {
    message: "La respuesta no puede incluir acompañantes.",
    path: ["companions"],
  })
  .refine((data) => {
    const names = [data.fullName, ...data.companions].map(canonicalName);
    return new Set(names).size === names.length;
  }, {
    message: "Hay nombres repetidos en la confirmación.",
    path: ["companions"],
  });
