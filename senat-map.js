(() => {
  const CONFIG = {
    root: '#senat-map-app',
    municipalitiesUrl: './obce.geojson', districtsUrl: './okresy.geojson',
    resultsUrl: './vysledky.json', colorsUrl: './barvy.json',
    inactiveColor: '#e7e5e1', width: 1100, height: 650
  };
  const fmtInt = new Intl.NumberFormat('cs-CZ');
  const fmtPct = new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:1,maximumFractionDigits:2});
  const root=d3.select(CONFIG.root);
  root.html('<svg class="senat-map-svg" role="img" aria-label="Výsledky senátních voleb 2026 po obcích"></svg><aside class="senat-tooltip" aria-live="polite"><button class="senat-close" type="button" aria-label="Zavřít">×</button><div class="senat-tooltip-content"></div></aside><p class="senat-note">Barevné obce hlasovaly v senátních volbách 2026. Šedé obce nebyly součástí tohoto volebního cyklu. Kliknutím detail uzamknete.</p>');
  const svg=root.select('svg').attr('viewBox',`0 0 ${CONFIG.width} ${CONFIG.height}`);
  const defs=svg.append('defs');
  const filter=defs.append('filter').attr('id','senat-pencil').attr('x','-5%').attr('y','-5%').attr('width','110%').attr('height','110%');
  filter.append('feTurbulence').attr('type','fractalNoise').attr('baseFrequency','.018').attr('numOctaves',2).attr('seed',7).attr('result','noise');
  filter.append('feDisplacementMap').attr('in','SourceGraphic').attr('in2','noise').attr('scale','.65').attr('xChannelSelector','R').attr('yChannelSelector','G');
  const mapLayer=svg.append('g'); const districtLayer=svg.append('g');
  const tooltip=root.select('.senat-tooltip'); const content=root.select('.senat-tooltip-content');
  let lockedCode=null, focusedNode=null;
  function escapeHtml(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
  function renderTooltip(r){
    const rows=r.candidates.map((c,i)=>`<div class="senat-row"><span>${i+1}. ${escapeHtml(c.name)}</span><strong>${fmtPct.format(c.pct)} %</strong></div>`).join('');
    content.html(`<h3>${escapeHtml(r.name)}</h3><div class="senat-meta">Obvod ${r.district} – ${escapeHtml(r.districtName)} · ${r.round}. kolo<br>Účast ${fmtPct.format(r.turnout)} % · platné hlasy ${fmtInt.format(r.valid)}</div><div class="senat-winner">Vítěz: ${escapeHtml(r.winner)} · náskok ${fmtPct.format(r.margin)} p. b.</div>${rows}`);
    tooltip.style('display','block');
  }
  function setFocus(node){if(focusedNode)d3.select(focusedNode).classed('is-focus',false);focusedNode=node;if(node){d3.select(node).classed('is-focus',true);svg.classed('has-focus',true)}else svg.classed('has-focus',false);}
  function placeTooltip(event){if(innerWidth<=600)return;const rr=root.node().getBoundingClientRect();let x=event.clientX-rr.left+14,y=event.clientY-rr.top+14;if(x+350>rr.width)x-=365;tooltip.style('left',`${Math.max(4,x)}px`).style('top',`${Math.max(4,y)}px`);}
  function unlock(){lockedCode=null;tooltip.classed('is-locked',false).style('display','none');setFocus(null);}
  tooltip.select('.senat-close').on('click',unlock); d3.select(document).on('keydown.senat',e=>{if(e.key==='Escape')unlock();});
  Promise.all([d3.json(CONFIG.municipalitiesUrl),d3.json(CONFIG.districtsUrl),d3.json(CONFIG.resultsUrl),d3.json(CONFIG.colorsUrl)]).then(([municipalities,districts,results,colors])=>{
    const projection=d3.geoMercator().fitExtent([[10,10],[CONFIG.width-10,CONFIG.height-10]],municipalities);
    const path=d3.geoPath(projection);
    const paths=mapLayer.selectAll('path').data(municipalities.features,d=>d.properties.code).join('path')
      .attr('class',d=>results[d.properties.code]?'senat-municipality is-active':'senat-municipality is-inactive')
      .attr('d',path).attr('fill',d=>{const r=results[d.properties.code];return r?(colors[`${r.district}-${r.winnerNumber}`]||'#777'):CONFIG.inactiveColor;})
      .attr('tabindex',d=>results[d.properties.code]?0:null).attr('aria-label',d=>results[d.properties.code]?`${d.properties.name}, otevřít výsledky`:null);
    paths.filter(d=>results[d.properties.code])
      .on('pointerenter',function(event,d){if(lockedCode)return;setFocus(this);renderTooltip(results[d.properties.code]);placeTooltip(event);})
      .on('pointermove',function(event){if(!lockedCode)placeTooltip(event);})
      .on('pointerleave',function(){if(lockedCode)return;setFocus(null);tooltip.style('display','none');})
      .on('click',function(event,d){event.stopPropagation();lockedCode=d.properties.code;setFocus(this);renderTooltip(results[lockedCode]);placeTooltip(event);tooltip.classed('is-locked',true);})
      .on('keydown',function(event,d){if(event.key==='Enter'||event.key===' '){event.preventDefault();lockedCode=d.properties.code;setFocus(this);renderTooltip(results[lockedCode]);tooltip.classed('is-locked',true);}});
    districtLayer.selectAll('path').data(districts.features).join('path').attr('class','senat-district').attr('d',path);
    svg.on('click',unlock);
  }).catch(error=>{console.error(error);root.html(`<div class="senat-error">Mapu se nepodařilo načíst. Spusťte soubory přes webový server, nikoli přímo pomocí file://. Detail: ${escapeHtml(error.message)}</div>`);});
})();