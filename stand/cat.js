/**
 * The logo's cat (apps/web/public/brand/mark.svg) as a free-standing figure in
 * the mark's own 1024 grid, body carried on past the frame. `look` moves the
 * pupils, `lid` (0 open, 1 shut) closes the eyes, `behind` places the orange cat,
 * `name` is written on the forehead.
 */
const HEAD = "C84 872 112 716 184 606L206 372C210 326 258 308 294 340L438 466C500 448 574 446 640 460L772 318C804 284 852 300 858 346L888 588C946 690 966 860 966 1060";
const BODY = `M84 1060${HEAD}V1700H84Z`;
const SHUT = "#29252c";

function catSvg({ id = "c", look = [36, -38], lid = 0, back = true, behind = [-190, -96], name = "", box = "0 200 1024 1100", style = "" } = {}) {
  const eye = (x, y) => `
    <circle cx="${x}" cy="${y + 14}" r="130" fill="url(#${id}-soft)"/>
    <g clip-path="url(#${id}-e${x})"><circle cx="${x}" cy="${y}" r="126" fill="url(#${id}-eye)"/>
      <g transform="translate(${look[0]} ${look[1]})"><circle cx="${x}" cy="${y}" r="68" fill="url(#${id}-pupil)"/><circle cx="${x + 24}" cy="${y - 26}" r="21" fill="#fff"/><circle cx="${x - 20}" cy="${y + 30}" r="9" fill="#fff" opacity=".55"/></g>
      <rect x="${x - 130}" y="${y - 130}" width="260" height="${260 * lid}" fill="${SHUT}"/></g>
    ${lid > 0.97 ? `<path d="M${x - 96} ${y + 60}Q${x} ${y + 118} ${x + 96} ${y + 60}" fill="none" stroke="#ffd2b0" stroke-width="13" stroke-linecap="round"/>` : ""}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" style="overflow:visible;display:block;${style}"><defs>
    <linearGradient id="${id}-cat" x1=".6" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#4b4650"/><stop offset=".28" stop-color="#211e24"/><stop offset=".6" stop-color="#0e0d10"/></linearGradient>
    <linearGradient id="${id}-back" x1=".5" y1="0" x2=".45" y2="1"><stop offset="0" stop-color="#ff9a62"/><stop offset=".3" stop-color="#e2470f"/><stop offset=".7" stop-color="#8d2204"/></linearGradient>
    <linearGradient id="${id}-rim" x1=".5" y1="0" x2=".45" y2=".5"><stop offset="0" stop-color="#ffd2b0"/><stop offset="1" stop-color="#ffd2b0" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}-eye" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#fbf6ef"/><stop offset="1" stop-color="#d9cfc4"/></radialGradient>
    <radialGradient id="${id}-pupil" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="#4a4a55"/><stop offset=".6" stop-color="#0b0b0e"/></radialGradient>
    <radialGradient id="${id}-soft"><stop offset=".85" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}-e404"><circle cx="404" cy="750" r="126"/></clipPath><clipPath id="${id}-e690"><circle cx="690" cy="722" r="126"/></clipPath>
    <clipPath id="${id}-b"><path d="${BODY}"/></clipPath></defs>
    ${back ? `<g transform="translate(${behind[0]} ${behind[1]}) rotate(-5 520 800)"><path d="${BODY}" fill="url(#${id}-back)"/><path d="${BODY}" fill="none" stroke="url(#${id}-rim)" stroke-width="6" opacity=".7"/></g>` : ""}
    <path d="${BODY}" fill="url(#${id}-cat)"/><g clip-path="url(#${id}-b)"><path d="${BODY}" fill="none" stroke="url(#${id}-rim)" stroke-width="20"/></g>
    ${name && `<text x="542" y="566" text-anchor="middle" font-family="Geist" font-weight="600" font-size="46" letter-spacing="-2" fill="#fff">${name}</text>`}
    ${eye(404, 750)}${eye(690, 722)}</svg>`;
}
