import { formats, type Format } from "../src/contracts/presets";
import {
  productionSchema,
  type Brand,
  type Production,
  type Scene,
  type TemplateName,
} from "../src/contracts/schemas";

type TemplateScene = Omit<Scene, "durationFrames" | "assetIds"> & {
  seconds: number;
};
type Recipe = {
  title: string;
  format: Format;
  platform: Production["platform"];
  objective: string;
  scenes: TemplateScene[];
};

export const templates = {
  "saas-launch": {
    title: "Lanzamiento SaaS",
    format: "horizontal",
    platform: "website",
    objective:
      "Introducir el cambio, mostrar una interacción y cerrar con el nombre del producto.",
    scenes: [
      {
        id: "promesa",
        kind: "title",
        theme: "ink",
        seconds: 3,
        label: "LANZAMIENTO",
        headline: ["Tu trabajo,", "en una vista."],
        copy: "Organiza proyectos en una línea de tiempo compartida.",
      },
      {
        id: "producto",
        kind: "product",
        theme: "paper",
        seconds: 5,
        label: "PRODUCTO / DEMOSTRACIÓN",
        headline: ["De la idea", "a la entrega."],
        display: "browser",
      },
      {
        id: "cierre",
        kind: "end",
        theme: "ink",
        seconds: 3,
        headline: ["Plan de vuelo"],
        copy: "Explora la vista de proyectos.",
      },
    ],
  },
  "product-demo": {
    title: "Demo de producto",
    format: "feed",
    platform: "multi",
    objective: "Enseñar un flujo principal con una vista previa del resultado.",
    scenes: [
      {
        id: "demo",
        kind: "product",
        theme: "paper",
        seconds: 5,
        label: "DEMOSTRACIÓN",
        headline: ["Revisa", "tu actividad."],
        display: "phone",
        copy: "Toca la semana que quieres explorar.",
      },
      {
        id: "resultado",
        kind: "data",
        theme: "ink",
        seconds: 4,
        label: "REGISTRO / EJEMPLO ILUSTRATIVO",
        headline: ["Una vista", "del progreso."],
        metrics: [
          { label: "Semana", value: 63, unit: "%" },
          { label: "Objetivo", value: 75, unit: "%" },
        ],
      },
    ],
  },
  "instagram-reel": {
    title: "Instagram Reel",
    format: "vertical",
    platform: "instagram",
    objective: "Construir un microrelato que se pueda seguir sin audio.",
    scenes: [
      {
        id: "gancho",
        kind: "title",
        theme: "ink",
        seconds: 3,
        headline: ["Mira", "más cerca."],
        copy: "Seis segundos para ver cómo cambia una idea.",
      },
      {
        id: "gesto",
        kind: "type",
        theme: "accent",
        seconds: 3,
        label: "REEL",
        headline: ["Un gesto.", "Una idea."],
        copy: "Un gesto basta para cambiar el encuadre.",
      },
      {
        id: "firma",
        kind: "end",
        theme: "ink",
        seconds: 3,
        headline: ["En foco"],
        copy: "El detalle guía la mirada.",
      },
    ],
  },
  corporate: {
    title: "Presentación corporativa",
    format: "horizontal",
    platform: "internal",
    objective: "Compartir el propósito y una práctica concreta de un equipo.",
    scenes: [
      {
        id: "proposito",
        kind: "title",
        theme: "paper",
        seconds: 4,
        label: "NUESTRO EQUIPO",
        headline: ["Diseñar", "en conjunto."],
        copy: "Una manera de trabajar con un objetivo compartido.",
      },
      {
        id: "practica",
        kind: "data",
        theme: "ink",
        seconds: 5,
        label: "ENCUADRE / EJEMPLO ILUSTRATIVO",
        headline: ["Medir permite", "aprender."],
        metrics: [
          { label: "Cobertura", value: 76, unit: "%" },
          { label: "Revisión", value: 61, unit: "%" },
        ],
      },
      {
        id: "firma",
        kind: "end",
        theme: "ink",
        seconds: 3,
        headline: ["Equipo de diseño"],
        copy: "Compartamos el siguiente paso.",
      },
    ],
  },
  "technical-explainer": {
    title: "Explicación técnica",
    format: "horizontal",
    platform: "youtube",
    objective:
      "Explicar el recorrido de un evento con una señal visual continua.",
    scenes: [
      {
        id: "entrada",
        kind: "title",
        theme: "ink",
        seconds: 3,
        label: "ARQUITECTURA",
        headline: ["De evento", "a señal."],
        copy: "Una cola desacopla la entrada del procesamiento.",
      },
      {
        id: "flujo",
        kind: "data",
        theme: "accent",
        seconds: 5,
        label: "FLUJO / EJEMPLO ILUSTRATIVO",
        headline: ["Entrada.", "Proceso.", "Salida."],
        metrics: [
          { label: "Entrada", value: 80, unit: "%" },
          { label: "Procesado", value: 72, unit: "%" },
          { label: "Entrega", value: 71, unit: "%" },
        ],
      },
      {
        id: "salida",
        kind: "product",
        theme: "paper",
        seconds: 4,
        label: "OBSERVABILIDAD / DEMOSTRACIÓN",
        headline: ["Observa", "el recorrido."],
        display: "desktop",
        copy: "La misma clave correlaciona cada etapa.",
      },
    ],
  },
  "logo-reveal": {
    title: "Revelado de identidad",
    format: "square",
    platform: "multi",
    objective: "Resolver un gesto gráfico en la firma de una marca.",
    scenes: [
      {
        id: "gesto",
        kind: "logo",
        theme: "ink",
        seconds: 4,
        headline: ["Taller"],
        copy: "Una identidad en movimiento.",
      },
      {
        id: "firma",
        kind: "end",
        theme: "ink",
        seconds: 3,
        headline: ["Taller"],
        copy: "Diseño y movimiento.",
      },
    ],
  },
} satisfies Record<TemplateName, Recipe>;

export function instantiateTemplate(options: {
  id: string;
  template: TemplateName;
  brand: Brand;
  title?: string;
  format?: Format;
  fps?: Production["fps"];
}): Production {
  const recipe: Recipe = templates[options.template];
  const format = options.format ?? recipe.format;
  const fps = options.fps ?? 30;
  const { width, height } = formats[format];
  const scenes = recipe.scenes.map(
    ({ seconds, ...scene }, index, list): Scene => ({
      ...scene,
      assetIds: [],
      durationFrames: seconds * fps,
      transition:
        index < list.length - 1
          ? {
              type:
                scene.kind === "data" || scene.kind === "logo"
                  ? "match-cut"
                  : "mask",
              durationFrames: Math.round(fps * 0.4),
            }
          : undefined,
    }),
  );
  return productionSchema.parse({
    schemaVersion: 1,
    id: options.id,
    title: options.title ?? recipe.title,
    brandId: options.brand.id,
    template: options.template,
    objective: recipe.objective,
    audience: options.brand.audience,
    message: scenes[0]?.headline.join(" "),
    platform: recipe.platform,
    format,
    resolution: { width, height },
    fps,
    durationFrames: scenes.reduce(
      (sum, scene) =>
        sum + scene.durationFrames - (scene.transition?.durationFrames ?? 0),
      0,
    ),
    creativeDirection:
      "Composición editorial guiada por el kit y transiciones basadas en la continuidad visual.",
    references: [],
    storyboard: scenes.map((scene) => ({
      sceneId: scene.id,
      intent: scene.headline.join(" "),
      visual: scene.copy ?? "El titular conduce a la pieza visual principal.",
      movement: "Entrada escalonada y pausa de lectura.",
      sound: "Prueba visual en silencio.",
    })),
    scenes,
    assets: [],
    audio: [],
    narration: null,
    captions: [],
    budget: { currency: "USD", maxCents: 0 },
    restrictions: [...options.brand.restrictions],
    acceptanceCriteria: [
      "El mensaje y los elementos principales respetan el área segura.",
    ],
    state: "draft",
  });
}
