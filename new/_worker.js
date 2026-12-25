// Simulated backend for the original tracking app. Same number, same shipment for the day; it advances with real time.
const L=(c,cc)=>({address:{addressLocality:c,countryCode:cc}});
const SZ=L('SHENZHEN','CN'),HK=L('HONG KONG','HK'),DX=L('DUBAI','AE'),AC=L('ACCRA','GH');
const STEPS=[[0,'Shipment picked up',SZ],[9,'Processed at origin facility',SZ],[20,'Export customs cleared',HK],[30,'Departed on flight',HK],[39,'Arrived at transit hub',DX],[52,'Departed transit hub',DX],[63,'Arrived in destination country',AC],[75,'Held for import customs',AC],[99,'Customs cleared',AC],[112,'Out for delivery',AC],[118,'Delivered',AC]];
function shipment(id){
  let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const now=Date.now(),day=864e5,start=Math.floor(now/day)*day-(h%144)*36e5;
  const iso=t=>new Date(t).toISOString().slice(0,19);
  const events=STEPS.filter(s=>start+s[0]*36e5<=now).map(([hr,text,location])=>({timestamp:iso(start+hr*36e5),location,statusCode:text==='Delivered'?'delivered':'transit',status:text,description:text})).reverse();
  if(!events.length)events.push({timestamp:iso(now),location:SZ,statusCode:'pre-transit',status:'Shipment information received',description:'Shipment information received'});
  const s={id,service:'express',origin:SZ,destination:AC,status:events[0],details:{},events};
  if(events[0].statusCode!=='delivered')s.estimatedTimeOfDelivery=iso(start+118*36e5);
  return s;
}
const LABELS={ETA:'Estimated Delivery',From:'From',To:'To',code:'Tracking Code',destination:'Destination',origin:'Origin',express:'DHL Express',localTime:'Local time',noTime:'no time given',allShipmentUpdates:'All Shipment Updates',shipmentTimeline:'Shipment Timeline',shipmentDetails:'Shipment Details',moreshipmentdetails:'More Shipment Details',status:'Status',lastUpdated:'Last Update',location:'Location',serviceArea:'Service Area',eventNextStep:'Next Step',eventRemark:'Further Detail',trackingButtonLabel:'Track',trackingHeadline:'Track your shipment',trackingInputText:'Enter your tracking number(s)',trackingErrorText:'Please enter your tracking number(s)',contactCustomerService:'Customer Service',productName:'Service',a11yTrackingResultsContainerH2:'Tracking Results',shipmentNotifications:'Sign up for shipment notifications',statusUpdate:'Status Update'};
const UI={'ui---copyClose':'Close','ui---copyHidedetails':'Hide details','ui---copyShowdetails':'Show details','ui---copyPrint':'Print','ui---copyPiece':'Piece ID','ui---copyPieces':'Piece IDs','error---copyNoNumber':'Please enter at least one tracking code.','error---copyTooManyNumbers':'Please enter max 10 tracking codes.','error---copyValidation':'The tracking code is invalid. Please check your tracking number.','error---copyMultipleNumbers':'We found multiple numbers for your tracking code. Please select your shipment below.'};
for(const[k,v]of Object.entries(LABELS))UI['ui---labels---'+k]=v;
const COUNTRIES={CN:'China',HK:'Hong Kong',AE:'United Arab Emirates',GH:'Ghana'};
const json=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json','cache-control':'no-store'}});
export default{async fetch(req,env){
  const u=new URL(req.url),p=u.pathname;
  if(p==='/ru-ru/home'||p==='/ru-ru/home.html'){
    return Response.redirect('https://www.logistics.dhl.ru/ru-ru/home.html',301);
  }
  if(p==='/fr-en/home/tracking/tracking-parcel.html'||p==='/fr-en/home/tracking/tracking-freight.html'){
    return Response.redirect(new URL('/fr-en/home/tracking.html',req.url).toString(),302);
  }
  if(p==='/fr-en/home/redirect/express/terms-and-conditions.html'){
    return Response.redirect('https://mydhl.express.dhl/fr/en/legal/terms-and-conditions.html',302);
  }
  if(p==='/fr-en/home/global-forwarding/products-and-solutions/international-supply-chain.html'){
    const page=await env.ASSETS.fetch(new Request(new URL('/assets/cdhl-404.html',req.url)));
    const html=await page.text();
    return new Response(html,{status:404,headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300'}});
  }
  if(p==='/utapi'){
    const id=(u.searchParams.get('trackingNumber')||'').trim().toUpperCase();
    return json({shipments:/^[A-Z0-9]{8,20}$/.test(id)?[shipment(id)]:[]});
  }
  // missing fragments must 404; otherwise Pages answers with the homepage and the tracking app pastes it into the page
  if(p.includes('/tracking-content-injection/')||p.startsWith('/global/')||p.startsWith('/api/csr/'))return new Response('',{status:404});
  if(p.startsWith('/api/i18n/tracktrace-config-general/'))return json(UI);
  if(p.startsWith('/api/i18n/tracktrace-countries/'))return json(COUNTRIES);
  if(p==='/fragments/cj-v2/gaq/api/postalLocation/countries'){
    u.pathname='/assets/fragments/cj-v2/gaq/api/postalLocation/countries.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p==='/fragments/cj-v2/gaq/api/configuration/v2/ots/FR/xbu'){
    u.pathname='/assets/fragments/cj-v2/gaq/api/configuration/v2/ots/FR.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p==='/fragments/cj-v2/gaq/api/configuration/v2/ots/FR'){
    u.pathname='/assets/fragments/cj-v2/gaq/api/configuration/v2/ots/FR.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p==='/fragments/cj-v2/gaq/api/configuration/v2/adt/FR'){
    u.pathname='/assets/fragments/cj-v2/gaq/api/configuration/v2/adt/FR.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p==='/fragments/cj-v2/gaq/api/quote' && req.method==='GET'){
    const get=(key,fallback='')=>u.searchParams.get(key)??fallback;
    const marketCountry=get('marketCountry','FR').toUpperCase();
    const originCountry=get('originCountry',marketCountry).toUpperCase();
    const destinationCountry=get('destinationCountry',marketCountry).toUpperCase();
    const domestic=originCountry===destinationCountry;
    const language=get('language','en').toLowerCase();
    const selectedSegment=get('selectedSegment','PRIVATE').toUpperCase();
    const shippingDate=get('option.SHIPPING_DATE',new Date().toISOString().slice(0,10));
    const deliveryDate=new Date(Date.parse(shippingDate+'T12:00:00Z')+864e5).toISOString().slice(0,10);
    const currencies={FR:'EUR',DE:'EUR',ES:'EUR',IT:'EUR',NL:'EUR',BE:'EUR',GB:'GBP',US:'USD',CA:'CAD'};
    const currency=currencies[marketCountry]||'EUR';
    const quantity=Math.max(1,Math.min(99,Number(get('items(0).quantity','1'))||1));
    const weight=Math.max(0.1,Number(get('items(0).weight','1'))||1);
    const dimensions={width:Number(get('items(0).width','15'))||15,height:Number(get('items(0).height','10'))||10,length:Number(get('items(0).length','20'))||20};
    const unitSystem=get('items(0).unitSystem','METRIC').toUpperCase();
    const packageCode=get('items(0).packageCode','PACKAGE');
    const settingsDangerousGoods=get('settingsDangerousGoods','false')==='true';
    const timestamp=new Date().toISOString();
    const initialSet={
      originCountry,destinationCountry,
      items:[{...dimensions,weight,notStackable:get('items(0).settingsNonStackable','false')==='true',packageCode,palletized:false,quantity,unitSystem}],
      bu:get('bu','EXP'),
      destinationCity:get('destinationCity',''),destinationFullZip:get('destinationFullZip',''),
      destinationUseFallback:get('destinationUseFallback','false')==='true',destinationZip:get('destinationZip',''),
      language,marketCountry,originCity:get('originCity',''),originFullZip:get('originFullZip',''),
      originUseFallback:get('originUseFallback','false')==='true',originZip:get('originZip',''),
      receiverAddressType:get('receiverAddressType','RESIDENTIAL'),receiverType:get('receiverType','CONSUMER'),
      selectedSegment,senderType:get('senderType','CONSUMER'),settingsDangerousGoods
    };
    const hash=value=>{let h=2166136261;for(const ch of value)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return h.toString(16).padStart(8,'0')};
    const allPayments=['VISA','MASTERCARD','AMEX','PAYPAL','CASH','VISA_ELECTRON','MAESTRO'];
    const properties=[{key:'OFFER_ENDOFDAY',priority:1,promoted:true},{key:'TRACKING',priority:2,promoted:false},{key:'PROOF',priority:5,promoted:false}];
    const internationalKey='EXP_INTERNATIONAL_ENDOFDAY_'+(get('option.DOCUMENTS','false')==='true'?'DOC':'NONDOC');
    const easyKey=domestic?'EXP_EASY_DOC':'EXP_EASY_NON_DOC';
    const domesticKey='EXP_DOMESTIC_ENDOFDAY';
    const base=domestic?22.24+weight*1.5:69.35+weight*2.125;
    const easy=domestic?26+weight*2.5:73+weight*2.5;
    const call=easy+(domestic?12.24:10.6);
    const uuid=(method,key)=>{const h=hash([marketCountry,originCountry,destinationCountry,shippingDate,weight,method,key].join('|'));return h+'-'+h.slice(0,4)+'-4'+h.slice(1,4)+'-8'+h.slice(2,5)+'-'+h+h.slice(0,4)};
    const makeOffer=(key,method,amount,paymentOptions,addOns,extra={})=>{
      const id=uuid(method,key);
      return {
        type:'SIMPLE',id,key,addOns,acceptedPaymentMethods:method==='WALK'?[]:allPayments,
        acceptedPaymentOptions:paymentOptions,businessUnit:get('bu','EXP'),
        cutOffDateTime:shippingDate+'T16:00',estimatedDeliveryTime:deliveryDate+'T23:59',
        estimatedDeliveryTimeDisplayType:'LATEST_END_OF_DAY',information:[],literalPaymentMethods:[],
        pathToPurchaseLink:'/fragments/cj-v2/gaq/api/purchase/'+(method==='CALL'?'express':'express3')+'?quoteId='+id,
        ...(method==='CALL'?{}:{pathToPurchaseLinkType:'REDBOX_EXPRESS'}),
        price:{currencyCode:currency,tax:'WITH',amount:Number(amount.toFixed(2)),billingAmount:Number(amount.toFixed(2)),billingCurrencyCode:currency},
        properties,purchaseMethod:method,rank:0,...extra
      };
    };
    const offers=[
      makeOffer(domestic?domesticKey:internationalKey,'WALK',base,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}],{locatorLink:'/fr-en/home/customer-service.html'}),
      makeOffer(easyKey,'WALK',easy,['SERVICEPOINT'],[{key:'INSURANCE'}],{locatorLink:'/fr-en/home/customer-service.html'}),
      makeOffer(easyKey,'CLICK',easy,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}]),
      makeOffer(domestic?domesticKey:internationalKey,'CALL',call,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}],{supportContactInformation:{emails:[],phoneNumbers:[{phoneNumber:get('supportPhone','Contact CDHL customer service')} ]}})
    ];
    return json({initialSet,metadata:{buildProperties:[],earliestShippingDate:new Date().toISOString().slice(0,10),processingStart:timestamp,processingEnd:new Date(Date.now()+1).toISOString()},options:[{key:'DOCUMENTS',type:'boolean',value:get('option.DOCUMENTS','false')},{key:'SHIPPING_DATE',type:'date',value:shippingDate}],staticOffers:[],offers});
  }
  if((p==='/fragments/cj-v2/gaq/api/purchase/express3'||p==='/fragments/cj-v2/gaq/api/purchase/express') && req.method==='GET'){
    const quoteId=u.searchParams.get('quoteId')||'cdhl-quote';
    return json({status:'SIMULATED',confirmationNumber:'CDHL-'+quoteId.replace(/[^A-Z0-9]/gi,'').slice(0,12).toUpperCase(),quoteId,message:'Quote purchase handoff simulated'});
  }
  if(p==='/fragments/cj-v2/gaq/api/postalLocation' && req.method==='GET'){
    const countryCode=(u.searchParams.get('countryCode')||'FR').toUpperCase();
    const city=(u.searchParams.get('city')||'').trim().toUpperCase();
    const postalCode=(u.searchParams.get('postalCode')||'').trim();
    const names={FR:'FRANCE',GB:'UNITED KINGDOM',DE:'GERMANY',ES:'SPAIN',IT:'ITALY',NL:'NETHERLANDS',BE:'BELGIUM',US:'UNITED STATES',CA:'CANADA'};
    const postcodeMap={FR:{PARIS:'75001',LYON:'69001',MARSEILLE:'13001',BORDEAUX:'33000',LILLE:'59000',TOULOUSE:'31000',NICE:'06000'},DE:{BERLIN:'10115',MUNICH:'80331',HAMBURG:'20095',FRANKFURT:'60311'},GB:{LONDON:'SW1A 1AA',MANCHESTER:'M1 1AE',BIRMINGHAM:'B1 1AA'},US:{'NEW YORK':'10001','LOS ANGELES':'90012',CHICAGO:'60601'}};
    const cityByPostcode=Object.entries(postcodeMap[countryCode]||{}).find(([,code])=>code===postalCode)?.[0]||'';
    const resolvedCity=city||cityByPostcode;
    const knownPostcode=(postcodeMap[countryCode]||{})[resolvedCity]||'';
    const item=resolvedCity?{city:resolvedCity,cityLocalized:resolvedCity,countryCode,countryName:names[countryCode]||countryCode,postalCode:String(postalCode||knownPostcode||'00000')}:null;
    return json({postalLocationList:item?[item]:[],frequentPostalLocationList:[]});
  }
  if(p==='/fragments/cj-v2/fs/api/configuration/v2/fs/FR'){
    u.pathname='/assets/fragments/cj-v2/fs/api/configuration/v2/fs/FR.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p==='/fragments/cj-v2/fs/api/cj/admin/businessLeadConfiguration/FR'){
    u.pathname='/assets/fragments/cj-v2/fs/api/cj/admin/businessLeadConfiguration/FR.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p.startsWith('/content/')||p.startsWith('/etc/')||p.startsWith('/etc.clientlibs/')){
    u.pathname='/assets'+(p.startsWith('/etc.clientlibs/')?'/etc/clientlibs/'+p.slice('/etc.clientlibs/'.length):p);
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p.startsWith('/fragments/')){u.pathname='/assets'+p;return env.ASSETS.fetch(new Request(u,req));}
  if(p==='/assets/bLFIq/8oIB1/KSSiBv/dFKo/zwh3/LiNi/ZQQ/RIHwfCSpY'){
    const asset=await env.ASSETS.fetch(req);
    const headers=new Headers(asset.headers);
    headers.set('content-type','text/css; charset=utf-8');
    return new Response(asset.body,{status:asset.status,headers});
  }
  const r=await env.ASSETS.fetch(req);
  // pages ask for sized pictures (image_coreimg_80_1197_jpeg); the copy holds one size (image_coreimg_jpeg)
  const q=p.replace(/_coreimg_\d+_\d+_(jpe?g|png)\//,'_coreimg_$1/');
  if(q===p||(r.ok&&(r.headers.get('content-type')||'').startsWith('image/')))return r;
  u.pathname=q;return env.ASSETS.fetch(new Request(u,req));
}};
