const icons={
random:'M3 6h3c4 0 7 12 11 12h4m-4-4 4 4-4 4M3 18h3c1.5 0 2.7-1.7 4-3.7M14 9c1-1.7 2.2-3 3-3h4m-4-4 4 4-4 4',
back:'M20 12H4m6-6-6 6 6 6',
rotate:'M5 16c-5-2-4-5 1-7 4-1.5 12-1 15 1 4 4-2 7-10 7m3-3-3 3 3 3M12 3v7',
plinth:'M2 5h20v11H2zM4 16v4h16v-4M2 13h20M9 5v8M15 5v8',
material:'M3 3h7v14.5a3.5 3.5 0 0 1-7 0ZM10 9.5l6-6 5 5L10 19M6.5 21H21v-7h-5.5M5.8 17.5a.7.7 0 1 0 1.4 0 .7.7 0 1 0-1.4 0',
camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
fittings:'M3 5h6v14H3zM15 5h6v14h-6zM9 8h6v8H9zM12 8v8M6 9v.2M6 15v.2M18 9v.2M18 15v.2',
technical:'M4 7l8-4 8 4v10l-8 4-8-4zm0 0 8 4 8-4m-8 4v10M4 17l2-1m2-1 2-1m2-1v-2m0-2V7m0-2V3m2 11 2 1m2 1 2 1',
section:'M3 5h18v14H3zM9 2v20M3 10l5-5m-5 10 6-6m-5 10 5-5m4-2h8',
lab:'M9 4H4v17h16V4h-5M9 2h6v4H9zM8 11l1.5 1.5L12 10M14 11h2M8 16l1.5 1.5L12 15M14 16h2',
cube:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10',
diagonal:'M5 19 19 5M5 5h14v14',
kitchen:'M2 9h20v11H2zM2 13h9m0-4v11m5-11v11M3 20v2m18-2v2M5 9V5a2 2 0 0 1 4 0v1',
collapse:'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5',

assist:'M12 2 3 6v6c0 5 5 9 9 10 4-1 9-5 9-10V6ZM8 12l3 3 5-6',
groove:'M2 12h7v5h6v-5h7v9H2zM9 3h6v6H9zM12 3v-1',
chart:'M3 3v18h18M7 15l5-6 4 3 5-7',
down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',next:'M4 12h16m-6-6 6 6-6 6',
box:'M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
cut:'M2 4h20v16H2zM2 14h14M16 4v16M9 4v10',
joint:'M3 8 12 3l9 5-5 3-4-2-4 2zM3 8v9l9 5 9-5V8M8 11v4l4 2 4-2v-4M12 22v-5',
undo:'M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2',
redo:'m15 4 6 6-6 6m6-6H10a7 7 0 0 0-7 7v2',
folder:'M3 19V5c0-1 .6-2 2-2h5l3 3h6a2 2 0 0 1 2 2v2M3 19l3-9h16l-3 10H5z',
save:'M3 5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM7 3v6h9V3M7 21v-7h10v7',
ruler:'M2 16 16 2l6 6L8 22ZM6 12l2 2m1-5 3 3m0-6 2 2',
explode:'m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5',
doors:'M2 5h20v15H2zM12 5v15m-3-8v1m6-1v1',
flipDoor:'M3 9h18l-4-4m4 10H3l4 4M3 3v3m18 12v3',
minus:'M5 12h14',plus:'M5 12h14M12 5v14',fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M3 15v5h5',
reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.3-2 2.8m0 3h.01',
settings:'M3 6h4m4 0h10M3 18h10m4 0h4M9 4a2 2 0 1 0 .001 4A2 2 0 0 0 9 4m6 12a2 2 0 1 0 .001 4A2 2 0 0 0 15 16',
close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6', more:'M11 12h1m6 0h1M4 12h1',
width:'M3 5v14M21 5v14M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4',
height:'M5 3h14M5 21h14M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4',
depth:'M2 13l9 9M13 2l9 9M6 18 18 6M6 12v6h6M12 6h6v6',
layers:'M2 8 12 3l10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
print:'M6 8V3h12v5M6 17H3a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3M6 14h12v7H6zM17 11h1',
download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
warning:'M12 3 2 21h20zM12 10v4m0 3v.1',
move:'M12 2v20m-4-4 4 4 4-4M8 6l4-4 4 4M2 12h20m-4-4 4 4-4 4M6 8l-4 4 4 4',
mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0ZM12 6v4',
eye:'M2 12Q12-3 22 12 12 27 2 12ZM9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
edit:'M4 15 16 3l5 5L9 20l-6 1ZM13 6l5 5',
}
export const icon=(name,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>'
export function renderIcons(){
  document.querySelectorAll('i[data-symbol]').forEach(el=>{el.outerHTML=icon(el.dataset.symbol)})
  document.querySelectorAll('[data-i]').forEach(el=>{
    el.innerHTML=icon(el.dataset.i)
    if(el.title)el.setAttribute('aria-label',el.title)
  })
}
