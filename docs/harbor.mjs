// Original vector artwork. The scene is a pure projection of the selected branch.
const paths = {
  rescue: 'M407 275 Q514 321 632 240',
  light: 'M407 275 Q310 215 199 244',
  supply: 'M407 275 Q398 353 270 351',
}
const destinations = { rescue: [612, 254], light: [221, 245], supply: [285, 347] }
const icons = {
  rescue: '<path d="M2 14h20l-5 5H6zM6 14V9h12v5M12 9V3m0 0 4 3h-4M2 22l3-1 4 1 4-1 4 1 4-1"/>',
  light: '<path d="m8 21 1-11h6l1 11m-10 0h12M8 7l4-4 4 4M10 7h4v3h-4zM2 5l4 2-4 2m20-4-4 2 4 2"/>',
  supply: '<path d="M6 3h10v4l3 3v11H5V8l4-2h4V3M8 12l8 6m0-6-8 6"/>',
}
const fixed = (n) => Math.round(n * 10) / 10
function repeat(n, make) {
  return Array.from({ length: n }, (_, i) => make(i)).join('')
}

export function drawHarbor(host) {
  let seed = 391
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pine = (x, y, h) =>
    '<use href="#spruce" transform="translate(' + x + ' ' + y + ') scale(' + fixed(h / 70) + ')"/>'
  const mountain = (height, base, color, step) => {
    const points = []
    for (let x = 0; x <= 920; x += step) {
      const y = base - Math.max(0, Math.abs(x - 500) / 490) * height * 0.58 - random() * height * 0.55
      points.push(fixed(x) + ',' + fixed(y))
      points.push(fixed(x + step * 0.4) + ',' + fixed(y + random() * 11))
    }
    return '<polygon points="0,217 ' + points.join(' ') + ' 920,217" fill="' + color + '"/>'
  }
  const stars = repeat(
    90,
    () =>
      '<circle cx="' +
      fixed(random() * 820) +
      '" cy="' +
      fixed(random() * 154) +
      '" r="' +
      fixed(0.3 + random() * 1.1) +
      '" fill="#fff5d5" opacity="' +
      fixed(0.25 + random() * 0.7) +
      '"/>',
  )
  const glints = repeat(440, () => {
    const x = random() * 850 - 16,
      y = 193 + random() * 226
    const width = 2 + random() * (8 + (y - 180) * 0.18)
    const tint = Math.abs(x - 528) < (y - 142) * 0.45 && random() > 0.3 ? '#ffbd83' : '#66c9c5'
    return (
      '<path d="M' +
      fixed(x) +
      ' ' +
      fixed(y) +
      'h' +
      fixed(width) +
      '" stroke="' +
      tint +
      '" opacity="' +
      fixed(0.05 + 0.32 * random()) +
      '" stroke-width="' +
      fixed(0.45 + random()) +
      '"/>'
    )
  })
  const reflection = (x, y, hue) =>
    repeat(29, (i) => {
      const length = (1 + random()) * (27 - i * 0.65),
        start = x - length / 2 + random() * 21 - 10
      return (
        '<path d="M' +
        fixed(start) +
        ' ' +
        fixed(y + i * 3.3) +
        'h' +
        fixed(length) +
        '" stroke="' +
        hue +
        '" stroke-width="' +
        fixed(1.1 + random() * 1.5) +
        '" opacity="' +
        fixed(0.72 - i * 0.021) +
        '"/>'
      )
    })
  const clouds = repeat(27, () => {
    const x = random() * 902 - 80,
      y = 72 + random() * 100
    return (
      '<path fill="#ffbfac" opacity="' +
      fixed(0.05 + random() * 0.15) +
      '" d="M' +
      fixed(x) +
      ' ' +
      fixed(y) +
      'l30 -1 9 -3 8 1 9 -4 12 1 15 5 39 2z"/>'
    )
  })
  const mist = repeat(
    8,
    (i) =>
      '<path fill="#b6d2df" opacity=".15" d="M' +
      (i * 142 - 250) +
      ' ' +
      (160 + 5 * i) +
      ' q56 -9 116 -4 t148 4z"/>',
  )
  const buoys = repeat(
    5,
    (i) =>
      '<g transform="translate(' +
      (470 + 60 * i) +
      ' ' +
      (321 + Math.sin(i) * 24) +
      ')"><path d="M-4 0h8l-2-3h-4z" fill="#ec8255"/><path d="M0 -8v6" stroke="#493942"/><circle cy="-8" r="1.4" fill="#ffdda4"/></g>',
  )
  const survivors = repeat(
    9,
    (i) =>
      '<use href="#person" class="castaway" transform="translate(' +
      (628 + i * 8.2) +
      ' ' +
      (227 - ((i + 1) % 3) * 2) +
      ')"/>',
  )
  const routeLines = Object.entries(paths)
    .map(([key, path]) => '<path class="course" id="to-' + key + '" d="' + path + '"/>')
    .join('')
  host.innerHTML = `<svg viewBox="0 0 820 430" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
   <stop stop-color="#091934"/><stop offset=".35" stop-color="#223466"/><stop offset=".62" stop-color="#724f77"/>
   <stop offset=".82" stop-color="#f59074"/><stop offset="1" stop-color="#ffcb80"/>
  </linearGradient>
  <linearGradient id="sea" x1="0" x2="0" y2="1">
   <stop stop-color="#4e7891"/><stop offset=".24" stop-color="#1d6276"/><stop offset=".76" stop-color="#0e4256"/><stop offset="1" stop-color="#0a2736"/>
  </linearGradient>
  <linearGradient id="flare" x1="0" x2="1" y2="0"><stop stop-color="#fff6b0" stop-opacity=".74"/><stop offset="1" stop-color="#fff6b0" stop-opacity="0"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#ffea9e"/><stop offset=".24" stop-color="#ffbe61" stop-opacity=".55"/><stop offset="1" stop-color="#ffaa5f" stop-opacity="0"/></radialGradient>
  <radialGradient id="shallow"><stop stop-color="#3bad9f" stop-opacity=".55"/><stop offset="1" stop-color="#48bba5" stop-opacity="0"/></radialGradient>
  <linearGradient id="moon" x1="0" x2="0" y2="1"><stop stop-color="#fff9ce"/><stop offset="1" stop-color="#ffd592"/></linearGradient>
  <g id="spruce"><path d="M-2 -13h4V1h-4z" fill="#46313c"/><path fill="#092e38" d="M0 -70 -10 -45 -6 -47 -15 -28 -8 -32 -18 -10 -5 -14 0 -12 17 -11 9 -32 14 -28 6 -48 11 -45z"/><path fill="#306059" d="M0 -70 1 -47 5 -49 0 -36 5 -38 2 -32 11 -27 3 -29 2 -21 12 -11 17 -11 9 -32 14 -28 6 -48 11 -45z"/></g>
  <g id="person"><path d="M-2 0v-6l2-2 3 2v6" fill="#f99d51"/><circle cy="-9" r="2.6" fill="#ffd297"/><path d="M-3 -10q3-6 6 0z" fill="#262d49"/></g>
  <g id="cabin">
   <path fill="#cb7c4c" d="M0 0v-23l15-15 16 15V0z"/><path fill="#814840" d="M31 -23h30V0H31z"/>
   <path fill="#513449" d="M-5 -18l20-22h33l19 22H31L15 -34 0 -18z"/>
   <path d="M15-40h33l19 22H32z" fill="#a44538"/><path stroke="#e97e4a" stroke-width="2" d="M14-39h33l17 20"/>
   <path fill="#292b37" d="M11 0v-16h10V0M38-14h8v9h-8zM51-14h7v9h-7z"/><path fill="#ffd690" d="M13 -15h6v14h-6zM39 -13h6v6h-6zM52 -13h5v6h-5z"/>
   <path d="M36-32v-13h7v19" fill="#4e3540"/><circle cx="16" cy="-7" r="28" fill="url(#glow)" opacity=".35"/>
  </g>
 </defs>
 <path fill="url(#dusk)" d="M0 0h820v226H0z"/>
 ${stars}
 <circle cx="534" cy="143" r="128" fill="url(#glow)" opacity=".6"/>
 <circle cx="534" cy="143" r="44" fill="url(#moon)"/>
 <path d="M452 143h123l39 3H500zM497 159l33-2 66 3z" fill="#fdb483" opacity=".65"/>
 ${clouds}
 ${mountain(102, 189, '#735275', 58)}
 ${mountain(94, 202, '#523f62', 50)}
 ${mountain(78, 210, '#273856', 67)}
 <path d="M-5 115l55 22 28-5 43 26 45 5 47 24 76 3 57 15H0zM820 107l-31 22-33 3-14 18-19-3-40 18-22 6-23 18-75 15h257z" fill="#162d46"/>
 <g opacity=".95">${repeat(28, (i) => pine(713 + i * 4, 170 - Math.floor(i * 1.4), 14 + random() * 34))}</g>
 <g class="haze">${mist}</g>
 <path fill="url(#sea)" d="M0 194h820v236H0z"/>
 <path d="M254 195h408" stroke="#f7ab8f" opacity=".55"/>
 <path d="M510 194h39l48 166H444z" opacity=".08" fill="#ffb46a"/>
 <g stroke-linecap="round">${glints} ${reflection(535, 194, '#ffcc8d')}</g>
 <g fill="none" stroke="#d8d9c4" stroke-width="1.7" opacity=".82">
  <path d="M381 119q6-3 11 3 2-7 8-8M409 93q7-2 11 3 3-6 9-7M437 111q4-1 8 2 2-4 6-5"/>
 </g>
 <ellipse cx="134" cy="251" rx="197" ry="59" fill="url(#shallow)"/>
 <path d="M0 260q58 8 100-1t65-9 50-14 28-8 40-9" fill="none" stroke="#8ec9b7" stroke-width="2" opacity=".55"/>
 <path d="M0 197l43 3 39-19 34 7 23-4 79 12 34 23-31 6-17 20-80 9-46-5L0 264z" fill="#0c2435"/>
 <path d="M36 207l46-24 40 7 20-8 64 12 38 23-36-2-23 12-69-2-24 8-43-7z" fill="#34645a"/>
 <path d="M94 212l31 4-14 28-38 4zM144 223l44-4 24-11-17 29-31 14-25-10zM32 220l29 2-15 24-37 7z" fill="#233949"/>
 <path d="M73 205l42-7 18-8 66 6 19 7-22 7-55 6-43-7z" fill="#7e9165"/>
 ${pine(38, 206, 124)}${pine(66, 200, 93)}${pine(97, 202, 54)}${pine(8, 219, 136)}
 ${pine(220, 211, 52)}${pine(237, 210, 36)}
 <use href="#cabin" transform="translate(95 206) scale(.8)"/>
 <path stroke="#cfaa75" stroke-width="5" fill="none" d="M161 197q38 1 31 11t19 7"/>
 <g>
  <path d="M139 198l10-91h28l11 91z" fill="#eee0b9"/>
  <path d="M169 108l5 90h15l-12-90z" fill="#a48583"/>
  <path fill="#b84a3d" d="M147 126h32l2 18h-36zM143 163h40l3 17h-45z"/>
  <path d="M171 126h8l2 18h-9zM173 163h10l3 17h-12z" fill="#8d3540"/>
  <path d="M136 197h55v6h-55zM154 197v-14h8v14zM153 107h6v13h-6zM153 148h6v11h-6z" fill="#162b38"/>
  <path d="M136 98h53v6h-53zM140 103l8 8h30l8-8zM146 97V79h34v18z" fill="#142339"/>
  <path d="M137 98v-8h51v8m-47-8v7m42-7v7" stroke="#1a2b44" fill="none" stroke-width="2"/>
  <path d="M142 79l21-16 21 16z" fill="#d75b45"/><path d="M163 63v-12" stroke="#2c263d" stroke-width="3"/>
  <path d="M163 63l21 16h-10z" fill="#963844"/>
  <g class="lit">
   <path d="M162 83l306-40v125L162 93z" fill="url(#flare)" opacity=".48" class="ray"/>
   <circle cx="162" cy="87" r="41" fill="url(#glow)"/>
   <path fill="#ffe9a0" d="M149 81h6v14h-6zM158 81h9v14h-9zM170 81h6v14h-6z"/>
   <circle cx="163" cy="87" r="4.5" fill="#fffcdc"/>
  </g>
 </g>
 ${pine(45, 240, 57)}${pine(79, 234, 40)}
 ${reflection(165, 250, '#ffb253')}
 <g fill="none" stroke="#b9dfc6" stroke-width="1.5" opacity=".55"><path d="M200 248l-28 8h-37l-10-2M100 259H70l-21 8H4M621 240l32 8 71-5M724 253h-49M642 249h-24"/></g>
 <ellipse cx="683" cy="241" rx="94" ry="29" fill="url(#shallow)"/>
 <g transform="rotate(14 702 213)">
  <path fill="#152434" d="M647 212h107l-19 23-56-1z"/><path fill="#7c4542" d="M651 219l8 10h74l10-11z"/>
  <path d="M696 215v-71m-29 69 29-64 46 63M696 174l27-11" stroke="#1b273b" stroke-width="3" fill="none"/>
  <path fill="#d2b18b" d="M698 156q-1 27 11 47l5-5 10 7 3-5 10 6z"/>
  <path fill="#c54c3e" d="M696 148v-12l23 5z"/>
 </g>
 <path fill="#122939" d="M589 236l23-14 14 3 9-7 20 1 12 5 17-2 28 7 15 10-36 6-60-5z"/>
 <path fill="#3c4a54" d="M601 231l18-10 12 3 20-8 22 7 28 1 11 6-66 3z"/>
 <path d="M620 223h78v5h-78z" fill="#b87d50"/>
 ${survivors}
 <path d="M748 250l9-10 15 6 17 3zM569 242l10-8 20 9zM304 222l14-4 9 4zM702 359l5-6 8 4 4 3z" fill="#192f41"/>
 ${buoys}
 <ellipse cx="188" cy="354" rx="191" ry="48" fill="url(#shallow)"/>
 <path d="M0 310l37-4 41 18 43-18 32 6 48 24-46 18-71 19L0 418z" fill="#183242"/>
 <path d="M0 326l42 2 20 8 54-19 31 2 30 13-23 16-102 27L0 399z" fill="#435b46"/>
 <path d="M0 367l37-19 22 1 64-17 56-3-13 19-80 18-26 18-60 24z" fill="#182c39"/>
 ${pine(34, 335, 83)}${pine(72, 334, 67)}${pine(114, 332, 58)}
 <use href="#cabin" transform="translate(86 344) scale(1.05)"/>
 <path d="M131 343h128v10H131z" fill="#7b5341"/>
 ${repeat(7, (i) => '<path d="M' + (141 + i * 19) + ' 338v23" stroke="#332d36" stroke-width="5"/>')}
 <path d="M135 343h125" stroke="#e8a966" stroke-width="3"/>
 <path d="M223 342v-27h13v8" stroke="#172638" stroke-width="3" fill="none"/>
 <circle cx="236" cy="322" r="26" fill="url(#glow)"/><circle cx="236" cy="322" r="3" fill="#fbdd86"/>
 ${reflection(235, 355, '#e89647')}
 <path d="M0 398l80-25 32 16 67-4 49 17 64 7 34 21H0zM820 296l-22 7-5 27-31 6-33 32-63 6-71 39-93 17h318z" fill="#092231"/>
 ${pine(770, 372, 76)}${pine(800, 353, 119)}${pine(720, 401, 68)}${pine(69, 411, 88)}${pine(12, 397, 112)}
 <g fill="none" stroke="#e7eff0" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="4 7">${routeLines}</g>
 <g id="launch" transform="translate(407 275)">
  <g class="boat-body">
   <path d="M-48 9q37-4 87 1l-20 6h-43z" fill="#8decd8" opacity=".6"/>
   <path d="M-35-7l69-4-12 18-47 1z" fill="#bd5941"/>
   <path d="M-32-3l62-3-8 11h-48z" fill="#172c3b"/>
   <path d="M-12-9v-15H8l5 15z" fill="#f4d3a0"/><path d="M-15-24h26" stroke="#1b2a35" stroke-width="4"/>
   <path fill="#8b4533" d="M-9-21h6v7h-6zM0-21h6l3 7H0z"/>
   <path d="M-26-10v-26" stroke="#172638" stroke-width="3"/><path d="M-26-36l-17 6 17 4z" fill="#fcbb4f"/>
   <circle cx="17" cy="-10" r="18" fill="url(#glow)"/><circle cx="17" cy="-10" r="2.5" fill="#fff2c1"/>
   <path d="M-36-8L34-11" stroke="#f0bf7d" stroke-width="3"/>
  </g>
 </g>
 <g class="map-tags" font-size="16" font-family="Arial,sans-serif" font-weight="600" text-anchor="middle" fill="#fffef1">
   ${[
     ['Light', 261, 162, 72],
     ['Wreck', 647, 171, 78],
     ['Supply', 325, 330, 82],
   ]
     .map(
       ([word, x, y, width]) =>
         '<g transform="translate(' +
         x +
         ' ' +
         y +
         ')"><rect x="' +
         -width / 2 +
         '" y="-16" width="' +
         width +
         '" height="29" rx="14" fill="#081d2e" fill-opacity=".86"/><text y="4">' +
         word +
         '</text></g>',
     )
     .join('')}
 </g>
 </svg>`
  for (const [name, d] of Object.entries(icons)) {
    const label = document.querySelector('[data-move="' + name + '"] .act-name')
    label.insertAdjacentHTML(
      'afterbegin',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        d +
        '</svg>',
    )
  }
}

let animation
export function syncHarbor(host, state, cost, move, wentDark) {
  host.classList.toggle('fog', cost === 2)
  host.classList.toggle('unlit', wentDark)
  host
    .querySelectorAll('.castaway')
    .forEach((v, i) => (v.style.visibility = i >= state.waiting ? 'hidden' : 'visible'))
  animation?.cancel()
  const boat = host.querySelector('#launch')
  const path = host.querySelector('#to-' + move)
  if (
    !path ||
    !destinations[move] ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !boat.animate
  )
    return
  const len = path.getTotalLength()
  const stops = [0, 0.22, 0.48, 0.72, 0.94, 0.94, 0.72, 0.48, 0.22, 0].map((n) => {
    const p = path.getPointAtLength(len * n)
    return { transform: 'translate(' + p.x + 'px,' + p.y + 'px)' }
  })
  animation = boat.animate(stops, { duration: 1250, easing: 'ease-in-out' })
}
