import { Fragment } from 'react';

// Solo Firefox admite esta propiedad: es el único que no parte con guion (hyphens: auto) las palabras con mayúscula inicial.
const needsSoftHyphens = CSS.supports('-moz-appearance', 'none');
const syllable = /[aeiouáéíóúü][^aeiouáéíóúü]*?(?=(?:[bcfgp][lr]|[dt]r|ch|ll|rr|[b-df-hj-np-tv-zñ])[aeiouáéíóúü])/giu;
const splitWord = (word) => word.replace(syllable, (part, offset) => (offset + part.length < 2 ? part : `${part}|`)).split('|');

/**
 * Texto con guiones opcionales entre sílabas en las palabras con mayúscula inicial («Com·pe·ti·ción»), para
 * que en las tarjetas estrechas del diario no se partan sin guion en Firefox (R8). El guion lo pone el CSS
 * (.soft-hyphen), no el texto: no se copia ni entra en el nombre accesible. En el resto de navegadores y en
 * las palabras en minúscula basta `hyphens: auto`, y se devuelve el texto tal cual.
 */
export default function SoftHyphens({ text }) {
  if (!needsSoftHyphens || !text) return text;
  return <span>{text.split(/(?<!\p{L})(\p{Lu}\p{Ll}{5,})/u).map((piece, index) => (index % 2
    ? splitWord(piece).map((part, position) => <Fragment key={`${index}-${position}`}>{position > 0 && <span className="soft-hyphen" />}{part}</Fragment>)
    : piece))}</span>;
}
