const FOLDED =
  /<details>(?:(?!<details>)[\s\S])*?<\/details>|<sub>[\s\S]*?<\/sub>|<!--[\s\S]*?-->/gi

export const unfold = (text) => text.replace(FOLDED, ' ')
export const plain = (text) => text.replace(/<[^>]+>/g, '')
