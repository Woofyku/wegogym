/** La géométrie des badges, livrée avec l'appli : lue une seule fois ; un échec se retente à la visite suivante. */
let file: Promise<ArrayBuffer> | null = null;

export function badgeFile(): Promise<ArrayBuffer> {
  file ??= fetch(`${import.meta.env.BASE_URL}badges/models.bin`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.arrayBuffer();
  }).catch((e: unknown) => {
    file = null;
    throw e;
  });
  return file;
}
