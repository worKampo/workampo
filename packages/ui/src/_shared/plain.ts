// Case and accents do not matter in a search, on the text and on the query: «almacen» finds «Almacén».
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
