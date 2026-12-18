import { z } from "zod";

/** Schema for generic (non-invoice) documents. */
export const genericDocSchema = z.object({
  tipo: z.literal("GENERIC"),
  resumen_ejecutivo: z.string().min(10),
  entidades_clave: z.array(z.string().min(1)).min(1),
  fechas_importantes: z.array(
    z.object({
      fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha must be YYYY-MM-DD"),
      descripcion: z.string().min(1),
    })
  ),
  puntos_accion: z.array(z.string().min(1)),
  nivel_confianza: z.number().min(0).max(1),
});

export type GenericDocData = z.infer<typeof genericDocSchema>;
