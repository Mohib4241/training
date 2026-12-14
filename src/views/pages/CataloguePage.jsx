import {catalogueCards} from '../../models/catalogue.model.jsx';
import {navigate} from '../../controllers/router.controller.jsx';
import {usePageTour} from '../../controllers/pagetour.controller.jsx';

export function CataloguePage({inspection}){
 const guideHost=usePageTour(inspection?'hard-checklist':'catalogue');
 return <section id="catalogue">
  <div className="tr-guide-host" ref={guideHost}/>
  <div className="eyebrow">HARD SERVICES</div>
  <h1 data-guide="index-title">{inspection?'Maintenance learning':'Hard Services equipment'}</h1>
  <div className="hl-catalogue" data-guide="index-cards">{catalogueCards(inspection).map((card,n)=><article key={card.id}>
   <span className="hl-catalogue-symbol">{card.symbol}</span><h2>{card.name}</h2><strong>{card.group}</strong><p>{card.body}</p><small>{card.count}</small>
   {inspection?<div className="hl-checklist-links" data-guide={n===0?'index-open':undefined}>{card.links.map(link=><button type="button" key={link.label} onClick={()=>navigate(link.to)}>{link.label}</button>)}</div>:<button type="button" data-guide={n===0?'index-open':undefined} onClick={()=>navigate(card.links[0].to)}>{card.links[0].label}</button>}
  </article>)}</div>
 </section>;
}
