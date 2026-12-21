import {join} from './strumenti-ui.js'

export function mapHTML(a,units,selected){
  const s=Math.min(672/Math.max(80,a.w),215/Math.max(80,a.d)),w=s*a.w,h=s*a.d
  const active='#0b7258'
  return `<svg class="ix-map" role="img" aria-label="Pianta del piano, origine in basso a sinistra sul fronte" viewBox="-20 -22 ${w+40} ${h+48}" data-scale="${s}">
   <rect width="${w}" height="${h}" fill="white" stroke="#293630" stroke-width="1.2"/>
   <text x="${w/2}" y="-7" fill="#52605a" text-anchor="middle" font-size="11">Retro</text>
   <text y="${h+17}" font-size="11">0 · Fronte</text>
   ${join(units.filter(u=>u.end>a.x&&u.x<a.x+a.w&&!u.y),u=>{
    const l=Math.max(0,u.x-a.x)*s,r=Math.min(a.w,u.end-a.x)*s
    const z=Math.max(0,((u.z||0)-a.wall)*s),end=Math.min(h,((u.z||0)+u.q.d-a.wall)*s)
    if(end<=z)return ''
    return `<rect x="${l}" y="${z}" width="${r-l}" height="${end-z}" fill="none" stroke="#82918a" stroke-dasharray="4 4"/><text x="${(l+r)/2}" y="${end-5}" font-size="10" text-anchor="middle" fill="#637069">${u.id}</text>`
   })}
   ${join(a.cuts,(c,i)=>{
    const col=selected===i?active:'#697775'
    return `<g data-move="${i}" transform="translate(${c.x*s},${(a.d-c.y)*s})"><rect x="${-c.w*s/2}" y="${-c.d*s/2}" width="${Math.max(0,c.w*s)}" height="${Math.max(0,c.d*s)}" rx="${Math.max(0,c.r*s)}" stroke="${col}" stroke-width="1.4" fill="${selected===i?'#d3eee7':'#e7edeb'}"/><circle r="10" fill="${col}"/><text y=".34em" font-size="11" text-anchor="middle" fill="white">${i+1}</text></g>`
   })}
  </svg>`
}
