// Simulated backend for the original tracking app. Same number, same shipment for the day; it advances with real time.
const L=(c,cc)=>({address:{addressLocality:c,countryCode:cc}});
const SZ=L('SHENZHEN','CN'),HK=L('HONG KONG','HK'),DX=L('DUBAI','AE'),AC=L('ACCRA','GH');
const STEPS=[[0,'Shipment picked up',SZ],[9,'Processed at origin facility',SZ],[20,'Export customs cleared',HK],[30,'Departed on flight',HK],[39,'Arrived at transit hub',DX],[52,'Departed transit hub',DX],[63,'Arrived in destination country',AC],[75,'Held for import customs',AC],[99,'Customs cleared',AC],[112,'Out for delivery',AC],[118,'Delivered',AC]];
const UK_ECOMMERCE={"id":"123456789","service":"parcel-uk","division":"ecommerce","origin":{"address":{"countryCode":"GB"}},"destination":{"address":{"countryCode":"GB"}},"estimatedTimeOfDelivery":"2005-07-19T00:00:00Z","serviceUrl":"https://track.dhlparcel.co.uk/?nav=1&sn=123456789","returnFlag":false,"details":{"product":{"productName":"Premier 24"},"proofOfDeliverySignedAvailable":false,"totalNumberOfPieces":1,"weight":{"unitText":"kg","value":0},"volume":{"unitText":"cm³","value":0},"dimensions":{"height":{"unitText":"cm","value":0},"length":{"unitText":"cm","value":0},"width":{"unitText":"cm","value":0}}}};
const UK_ECOMMERCE_URL="https://api-eu.dhl.com/track/shipments?trackingNumber=123456789&service=parcel-uk&language=en&requesterCountryCode=FR&limit=20&offset=0";
function shipment(id){
  // Reference fixture captured from the public DHL demo response used in parity checks.
  if(id==='123456789')return UK_ECOMMERCE;
  let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const now=Date.now(),day=864e5,start=Math.floor(now/day)*day-(h%144)*36e5;
  const iso=t=>new Date(t).toISOString().slice(0,19);
  const events=STEPS.filter(s=>start+s[0]*36e5<=now).map(([hr,text,location])=>({timestamp:iso(start+hr*36e5),location,statusCode:text==='Delivered'?'delivered':'transit',status:text,description:text})).reverse();
  if(!events.length)events.push({timestamp:iso(now),location:SZ,statusCode:'pre-transit',status:'Shipment information received',description:'Shipment information received'});
  const s={id,service:'express',origin:SZ,destination:AC,status:events[0],details:{},events};
  if(events[0].statusCode!=='delivered')s.estimatedTimeOfDelivery=iso(start+118*36e5);
  return s;
}
const UI={"error---400":"Sorry, your tracking attempt was not successful. Please check your tracking number. (400)                     ","error---401":"Sorry, your tracking attempt was not successful. Please check your tracking number. (401)","error---404":"Sorry, your tracking attempt was not successful. Please check your tracking number.","error---405":"Sorry, your tracking attempt was not successful. Please check your tracking number. (405)","error---406":"Sorry, your tracking attempt was not successful. Please check your tracking number. (406)","error---429":"Sorry, your tracking attempt was not successful. Please check your tracking number. (429)","error---500":"Sorry, your tracking attempt was not successful. Please check your tracking number. (500)","error---504":"Sorry, your tracking attempt was not successful. Please check your tracking number. (504)","error---copyHandover":"We have identified your tracking request as possibly belonging to %servicename-placeholder% tracking. <br><a href=\"%handover%\" class=\"link link-internal link-red has-icon\" target=\"_blank\">Click here to get to the result</a>","error---copyMultipleNumbers":"We found multiple numbers for your tracking code. Please select your shipment below.","error---copyNoNumber":"Please enter at least one tracking code.","error---copySelectService":"Sorry, your tracking attempt was not successful. Please check your tracking number.","error---copyTooManyNumbers":"Please enter max 10 tracking codes.","error---copyValidation":"The tracking code is invalid. Please check your tracking number.","error---errorLink-voc":"Try a different tracking number","error---zipCodeRequestLimitReached":"Postal code request limit per individual user reached","notifications---zip---copy":"Or proceed without postal code","notifications---zip---headline":"Please enter receiver postal code for more information:","notifications---zip---placeholder":"Enter receiver postal code","service---ecommerce---customerConfirmationNumber":"Customer defined order confirmation number which is usually provided to consumers by webshops as the primary tracking number for CDHL eCommerce's tracking site.","service---ecommerce---ecommerceNumber":"Automatically created by CDHL eCommerce as an internal unique package identifier.","service---ecommerce---localTrackingNumber":"This is the tracking number of the delivery service provider. Here you can either find a link to the tracking site of the delivery service provider, or you can copy this tracking number to the website of your local delivery service provider (usually the public post) for possible additional tracking events.","ui---copyClose":"Close","ui---copyHidedetails":"Hide details","ui---copyPiece":"Piece ID","ui---copyPieces":"Piece IDs","ui---copyPrint":"Print","ui---copyShowdetails":"Show details","ui---labels---Departure Date":"Departure Date","ui---labels---ETA":"Estimated Delivery","ui---labels---ETD":"Estimated Time of Departure","ui---labels---Estimated Vessel Arrival":"Estimated Vessel Arrival","ui---labels---Estimated Vessel Departure":"Estimated Vessel Departure","ui---labels---Flight Number":"Flight Number","ui---labels---From":"From","ui---labels---Housebill":"Housebill","ui---labels---Location":"Location","ui---labels---POD Date":"Delivery Date / Time","ui---labels---POD Name":"Signed for by","ui---labels---To":"To","ui---labels---Total Weight kg":"Total Weight (kg)","ui---labels---a11yTrackingResultsContainerH2":"Tracking Results\n","ui---labels---airportOfDeparture":"airport Of Departure","ui---labels---airportOfDestination":"airport Of Destination","ui---labels---allShipmentUpdates":"All Shipment Updates","ui---labels---authenticateYourselfToViewMoreDetails":"Authenticate Yourself to View More Details","ui---labels---bluedart":"Blue Dart Express Limited","ui---labels---cargoDetails":"Cargo Details","ui---labels---cashOnDelivery":"CashOnDelivery","ui---labels---closeModal":"Close Modal","ui---labels---code":"Tracking Code","ui---labels---consignmentId":"Domestic Consignment ID","ui---labels---contact-voc":"Contact","ui---labels---contactCustomerService":"Customer Service","ui---labels---contactCustomerServiceExternalProvider":"If more information is needed, please contact:","ui---labels---containernumber":"Container Number","ui---labels---continueButtonCopy":"Continue","ui---labels---customerConfirmationNumber":"Customer Confirmation Number","ui---labels---customerReference":"Customer Reference Number","ui---labels---decContactCustomerServiceForMoreInformation":"Contact Customer service for more information","ui---labels---decContactYourShipperForMoreInformation":"Contact your shipper for more information","ui---labels---decGetMoreDetailsFromOurPartnerProvider":"Get more details from our partner","ui---labels---decGetMoreDetailsFromProvider":"Get more details from","ui---labels---decGetMoreDetailsFromShipper":"Get more details from your shipper","ui---labels---decVisitDhlEcommerceWebTrackForMoreDetails":"Visit CDHL eCommerce Web track for more details","ui---labels---destination":"Destination","ui---labels---destinationCityName":"Destination City Name","ui---labels---destinationPlaceholder":"Destination","ui---labels---detailLink":"Detailed Tracking Results","ui---labels---dgf":"CDHL Global Forwarding","ui---labels---dgf:airportOfDeparture":"Airport of Departure","ui---labels---dgf:airportOfDestination":"Airport of Destination","ui---labels---dgf:estimatedArrivalDate":"Estimated Arrival Date","ui---labels---dgf:estimatedDepartureDate":"Estimated Departure Date","ui---labels---dgf:placeOfAcceptance":"Place of Acceptance","ui---labels---dgf:placeOfDelivery":"Place of Delivery","ui---labels---dgf:portOfLoading":"Port of Loading","ui---labels---dgf:portOfUnloading":"Port of Unloading","ui---labels---dgf:vesselName":"Vessel Name","ui---labels---dgf:vesselNumber":"Vessel Number","ui---labels---dgf:voyageFlightNumber":"Voyage Flight Number","ui---labels---domesticid":"Customer Confirmation Number","ui---labels---doveButtonAriaLabel":"View more details","ui---labels---doveHeadline":"View more delivery details","ui---labels---doveInfoText":"The following information is available now:","ui---labels---doveText":"Confirm the contact information linked to this shipment to view more details.","ui---labels---dpi ":"Deutsche Post International","ui---labels---dsc":"CDHL Supply Chain","ui---labels---dspNumber":"Local Tracking Number","ui---labels---ecommerce":"CDHL eCommerce","ui---labels---ecommerce-americas":"CDHL eCommerce","ui---labels---ecommerce-apac":"CDHL eCommerce","ui---labels---ecommerce-europe":"CDHL eCommerce","ui---labels---ecommerce-iberia":"CDHL eCommerce Iberia","ui---labels---ecommerce-ppl":"CDHL eCommerce CZ  (PPL CZ)","ui---labels---ecommerce-tr":"ecommerce-tr","ui---labels---estimatedArrivalDate":"estimated Arrival Date","ui---labels---estimatedDepartureDate":"estimated Departure Date","ui---labels---eta":"Estimated Delivery Date","ui---labels---eventLog":"Event Log","ui---labels---eventNextStep":"Next Step","ui---labels---eventRemark":"Further Detail","ui---labels---expectedDelivery":"Expected Delivery","ui---labels---express":"CDHL Express","ui---labels---express-acs":"CDHL Express ACS","ui---labels---findContactButtonLabel":"Find Contact","ui---labels---freight":"CDHL Freight","ui---labels---go-to":"Go to {BU}","ui---labels---goToServicePoint":"Go to Servicepoint","ui---labels---grossweight":"Gross weight (kg)","ui---labels---helpfulcopy":"To protect your privacy, the Proof of Delivery is available after validation","ui---labels---kycUploadText":"KYC Upload","ui---labels---lastUpdated":"Last Update","ui---labels---loadingmeters":"Loading meters","ui---labels---localTime":"Local time","ui---labels---location":"Location","ui---labels---mailIdentifier":"eCommerce Number","ui---labels---masterbill":"Masterbill","ui---labels---masterdetails":"Masterdetails","ui---labels---more":"More","ui---labels---moreResults":"For more results, please track your shipment ","ui---labels---moreResultsLink":"here","ui---labels---moreshipmentdetails":"More Shipment Details","ui---labels---noTime":"no time given","ui---labels---ok":"OK","ui---labels---orderCode":"Order Code","ui---labels---origin":"Origin","ui---labels---originCityName":"Origin City Name","ui---labels---package":"Package","ui---labels---packages":"Packages","ui---labels---parcel-cz":"PPL CZ","ui---labels---parcel-de":"CDHL Parcel","ui---labels---parcel-nl":"CDHL eCommerce","ui---labels---parcel-pl":"CDHL eCommerce","ui---labels---parcel-uk":"CDHL eCommerce","ui---labels---pickupDate":"Pickup Date","ui---labels---piece":"Piece ID","ui---labels---pieces":"Piece IDs","ui---labels---placeOfAcceptance":"place Of Acceptance","ui---labels---portOfLoading":"port Of Loading","ui---labels---portOfUnloading":"port Of Unloading","ui---labels---post-de":"Deutsche Post","ui---labels---postCodeError":"Please enter receiver postal code","ui---labels---productName":"Service","ui---labels---productdescription":"This shipment is handled by","ui---labels---proofOfDelivery":"Get Proof of Delivery","ui---labels---proofOfDeliveryHeadline":"Proof of delivery","ui---labels---proofOfDeliveryText":"Get a document confirming that your shipment was delivered.","ui---labels---receiver":"Receiver","ui---labels---reference":"Reference","ui---labels---rerouteServiceLinkLabel":"Not at home? Select delivery options here","ui---labels---returnShipment":"Return Shipment","ui---labels---sameday":"CDHL SameDay","ui---labels---searchPieceIDs":"Search PieceIDs","ui---labels---sender":"Sender","ui---labels---serviceArea":"Service Area","ui---labels---servicePoint":"Service Point","ui---labels---shipment-id":"Shipment ID","ui---labels---shipmentDetails":"Shipment Details","ui---labels---shipmentNotifications":"Sign up for shipment notifications","ui---labels---shipmentNotificationsButtonCopy":"Set notifications","ui---labels---shipmentNotificationsHeadline":"Stay updated on your shipment","ui---labels---shipmentNotificationsText":"Get notified when your shipment status changes.","ui---labels---shipmentReference":"Shipper reference","ui---labels---shipmentTimeline":"Shipment Timeline","ui---labels---showTotalPieceIDs":"Show {{Available}} PieceIDs","ui---labels---showingXofYPieceIDsstring":"Showing {{Current}} of {{Available}} Piece IDs","ui---labels---signatoryName":"Signatory Name","ui---labels---smartposti":"SmartPosti","ui---labels---status":"Status","ui---labels---statusUpdate":"Status Update","ui---labels---svb":"Deutsche Post","ui---labels---taxAndDuty":"Please pay your duty and taxes here","ui---labels---theShipmentIsReadyForCollectionAt":"The shipment is ready for collection at this servicepoint","ui---labels---time":"Time","ui---labels---totalpieces":"Total Pieces","ui---labels---trackingButtonLabel":"Track","ui---labels---trackingErrorText":"Please enter your tracking number(s)","ui---labels---trackingHeadline":"Track your shipment","ui---labels---trackingInputText":"Enter your tracking number(s)","ui---labels---trackingReferenceTrackingText":"CDHL Express Reference Tracking","ui---labels---vesselName":"Vessel Name","ui---labels---volume":"Volume","ui---labels---volumne":"Volume","ui---labels---voyageFlightNumber":"voyage Flight Number","ui---labels---waybillnumber":"Waybill Number","ui---labels---webPODcopy":"Electronic Proof of Delivery","ui---labels---weight":"Weight","ui---labels---youreAuthenticated":"You're authenticated"};
const COUNTRIES={"ad":"Andorra","ae":"United Arab Emirates","af":"Afghanistan","ag":"Antigua and Barbuda","ai":"Anguilla","al":"Albania","am":"Armenia","ao":"Angola","ar":"Argentina","as":"American Samoa","at":"Austria","au":"Australia","aw":"Aruba","az":"Azerbaijan","ba":"Bosnia and Herzegovina","bb":"Barbados","bd":"Bangladesh","be":"Belgium","bf":"Burkina Faso","bg":"Bulgaria","bh":"Bahrain","bi":"Burundi","bj":"Benin","bl":"St. Barthélemy","bm":"Bermuda","bn":"Brunei","bo":"Bolivia","br":"Brazil","bs":"Bahamas","bt":"Bhutan","bw":"Botswana","by":"Belarus","bz":"Belize","ca":"Canada","cd":"Congo, The Democratic Republic of","cf":"Central African Republic","cg":"Congo","ch":"Switzerland","ci":"Ivory Coast","cj":"Channel Islands","ck":"Cook Islands","cl":"Chile","cm":"Cameroon","cn":"China, People's Republic","co":"Colombia","cr":"Costa Rica","cu":"Cuba","cv":"Cape Verde","cw":"Netherlands Antilles","cy":"Cyprus","cz":"Czech Republic","de":"Germany","dj":"Djibouti","dk":"Denmark","dm":"Dominica","do":"Dominican Republic","dz":"Algeria","ec":"Ecuador","ee":"Estonia","eg":"Egypt","er":"Eritrea","es":"Spain","et":"Ethiopia","fi":"Finland","fj":"Fiji","fk":"Falkland Islands","fo":"Faroe Islands","fr":"France","ga":"Gabon","gb":"United Kingdom","ge":"Georgia","gf":"Guiana (French)","gg":"Guernsey","gh":"Ghana","gi":"Gibraltar","gl":"Greenland","global":"Global","gm":"Gambia","gn":"Guinea Republic","gp":"Guadeloupe","gq":"Guinea-Equatorial","gr":"Greece","gt":"Guatemala","gu":"Guam","gw":"Guinea-Bissau","gy":"Guyana","hk":"Hong Kong, SAR China","hn":"Honduras","hr":"Croatia","ht":"Haiti","hu":"Hungary","ic":"Canary Islands","id":"Indonesia","ie":"Ireland, Republic of","il":"Israel","in":"India","iq":"Iraq","ir":"Iran","is":"Iceland","it":"Italy","je":"Jersey","jm":"Jamaica","jo":"Jordan","jp":"Japan","ke":"Kenya","kg":"Kyrgyzstan","kh":"Cambodia","ki":"Kiribati","km":"Comoros","kn":"St. Kitts and Nevis","kp":"Korea, The D.P.R of","kr":"Korea, Republic of","kv":"Kosovo","kw":"Kuwait","ky":"Cayman Islands","kz":"Kazakhstan","la":"Laos","lb":"Lebanon","lc":"St. Lucia","li":"Liechtenstein","lk":"Sri Lanka","lr":"Liberia","ls":"Lesotho","lt":"Lithuania","lu":"Luxembourg","lv":"Latvia","ly":"Libya","ma":"Morocco","mc":"Monaco","md":"Moldova, Republic of","me":"Montenegro","mf":"St. Maarten","mg":"Madagascar","mh":"Marshall Islands","mk":"Macedonia, Republic of","ml":"Mali","mm":"Myanmar","mn":"Mongolia","mo":"Macau, SAR China","mp":"Northern Mariana Islands","mq":"Martinique","mr":"Mauritania","ms":"Montserrat","mt":"Malta","mu":"Mauritius","mv":"Maldives","mw":"Malawi","mx":"Mexico","my":"Malaysia","mz":"Mozambique","na":"Namibia","nc":"New Caledonia","ne":"Niger","ng":"Nigeria","ni":"Nicaragua","nl":"Netherlands","no":"Norway","np":"Nepal","nr":"Nauru","nu":"Niue","nz":"New Zealand","om":"Oman","pa":"Panama","pe":"Peru","pf":"French Polynesia","pg":"Papua New Guinea","ph":"Philippines","pk":"Pakistan","pl":"Poland","pr":"Puerto Rico","pt":"Portugal","py":"Paraguay","qa":"Qatar","re":"Réunion","ro":"Romania","rs":"Serbia","ru":"Russian Federation","rw":"Rwanda","sa":"Saudi Arabia","sb":"Solomon Islands","sc":"Seychelles","sd":"Sudan","se":"Sweden","sg":"Singapore","sh":"St. Helena","si":"Slovenia","sk":"Slovakia","sl":"Sierra Leone","sn":"Senegal","so":"Somalia","sp":"Saipan","sq":"St. John","sr":"Suriname","ss":"South Sudan","st":"Sao Tome and Principe","sv":"El Salvador","sx":"St. Croix","sy":"Syria","sz":"Swaziland","ta":"Tortola","tc":"Turks and Caicos Islands","td":"Chad","tg":"Togo","th":"Thailand","ti":"Tahiti","tj":"Tajikistan","tl":"East Timor","tn":"Tunisia","to":"Tonga","tq":"St. Thomas","tr":"Turkey","tt":"Trinidad and Tobago","tv":"Tuvalu","tw":"Taiwan, China","tz":"Tanzania","ua":"Ukraine","ug":"Uganda","us":"United States of America","ut":"St. Eustatius","uy":"Uruguay","vc":"Caribbean","ve":"Venezuela","vg":"Virgin Islands (British)","vi":"Virgin Islands (US)","vn":"Vietnam","vu":"Vanuatu","wg":"Grenada","ws":"Samoa","xb":"Bonaire","ye":"Yemen","yt":"Mayotte","za":"South Africa","zm":"Zambia","zu":"Uzbekistan","zw":"Zimbabwe"};
const COOKIE_CONSENT_SCRIPT = "<script id=\"cdhl-cookie-consent-script\">\n(function(){\n  var key = \"cdhl-cookie-consent-v1\";\n  try { if (localStorage.getItem(key)) return; } catch(e) {}\n  var locale = (location.pathname.match(/^\\/([a-z]{2}-[a-z]{2})\\//) || [])[1] || \"fr-en\";\n  var root = document.createElement(\"div\");\n  root.id = \"cdhl-cookie-consent\";\n  var style = document.createElement(\"style\");\n  style.textContent = \"#cdhl-cookie-consent{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:flex-end;font-family:Arial,sans-serif;color:#fff}#cdhl-cookie-consent .cdhl-cookie-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.46)}#cdhl-cookie-consent .cdhl-cookie-panel{position:relative;box-sizing:border-box;width:100%;background:#2d2d2d;border:1px solid #777;padding:24px 30px;display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:28px}#cdhl-cookie-consent .cdhl-cookie-title{font-size:18px;font-weight:700;margin:0 0 12px}#cdhl-cookie-consent .cdhl-cookie-copy{font-size:13px;line-height:1.5;max-width:700px}#cdhl-cookie-consent a{color:#fff;text-decoration:underline;margin-right:8px}#cdhl-cookie-consent .cdhl-cookie-actions{display:flex;flex-direction:column;gap:10px;justify-content:center}#cdhl-cookie-consent button{border:0;background:#d40511;color:#fff;font-size:13px;font-weight:700;min-height:44px;padding:10px 12px;cursor:pointer}#cdhl-cookie-consent button:hover{background:#a9000a}#cdhl-cookie-consent .cdhl-cookie-settings{margin-top:12px;font-size:13px}#cdhl-cookie-consent .cdhl-cookie-settings label{display:block;margin:10px 0}#cdhl-cookie-consent .cdhl-cookie-settings input{margin-right:8px}@media(max-width:700px){#cdhl-cookie-consent .cdhl-cookie-panel{grid-template-columns:1fr;padding:18px;gap:16px}#cdhl-cookie-consent .cdhl-cookie-actions{display:grid;grid-template-columns:1fr}#cdhl-cookie-consent .cdhl-cookie-title{font-size:16px}}@media(min-width:1150px){#cdhl-cookie-consent .cdhl-cookie-panel{grid-template-columns:minmax(0,1fr) 420px}#cdhl-cookie-consent .cdhl-cookie-actions{flex-direction:row;align-items:center;gap:12px}#cdhl-cookie-consent .cdhl-cookie-actions button{flex:1;min-width:0}}\";\n  document.head.appendChild(style);\n  root.innerHTML = '<div class=\"cdhl-cookie-backdrop\"></div><section class=\"cdhl-cookie-panel\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"cdhl-cookie-title\"><div><h2 id=\"cdhl-cookie-title\" class=\"cdhl-cookie-title\">Consent for Data Processing</h2><div class=\"cdhl-cookie-copy\">This website uses cookies and similar technologies (hereinafter &quot;Technologies&quot;) that enable us to provide an optimized online experience and tailor content to your interests. By clicking &quot;Accept all&quot;, you consent that these Technologies may be stored and read on your device. This includes the creation of profiles to make our services as easy to use and as customer-specific as possible and to support our marketing activities. In addition, you consent to the sharing of data among CDHL Group companies and, where applicable, its transfer to countries without an equivalent level of data protection to the European Union. For more information and the option to withdraw or adjust your consent, please refer to &quot;Consent Settings&quot; at the bottom of the website.<br><a href=\"/' + locale + '/home/footer/privacy-notice.html\">Privacy notice</a><a href=\"/' + locale + '/home/footer/legal-notice.html\">Legal Notice</a></div></div><div class=\"cdhl-cookie-actions\"><button type=\"button\" data-choice=\"settings\">Consent Settings</button><button type=\"button\" data-choice=\"necessary\">Strictly Necessary Only</button><button type=\"button\" data-choice=\"all\">Accept All</button></div></section>';\n  document.body.appendChild(root);\n  function save(value){try{localStorage.setItem(key,value);}catch(e){}root.remove();}\n  root.querySelector('[data-choice=\"necessary\"]').addEventListener(\"click\",function(){save(\"necessary\");});\n  root.querySelector('[data-choice=\"all\"]').addEventListener(\"click\",function(){save(\"all\");});\n  root.querySelector('[data-choice=\"settings\"]').addEventListener(\"click\",function(){\n    root.querySelector(\".cdhl-cookie-copy\").innerHTML = 'Manage your consent preferences. Necessary technologies are always active. You can choose whether to allow functional, analytics and marketing technologies.<div class=\"cdhl-cookie-settings\"><label><input type=\"checkbox\" checked disabled>Necessary (always active)</label><label><input type=\"checkbox\" id=\"cdhl-cookie-functional\">Functional</label><label><input type=\"checkbox\" id=\"cdhl-cookie-analytics\">Analytics</label><label><input type=\"checkbox\" id=\"cdhl-cookie-marketing\">Marketing</label></div>';\n    var actions=root.querySelector(\".cdhl-cookie-actions\");\n    actions.innerHTML='<button type=\"button\" data-choice=\"necessary\">Strictly Necessary Only</button><button type=\"button\" data-choice=\"save\">Save Preferences</button>';\n    actions.querySelector('[data-choice=\"necessary\"]').addEventListener(\"click\",function(){save(\"necessary\");});\n    actions.querySelector('[data-choice=\"save\"]').addEventListener(\"click\",function(){save(JSON.stringify({functional:document.getElementById(\"cdhl-cookie-functional\").checked,analytics:document.getElementById(\"cdhl-cookie-analytics\").checked,marketing:document.getElementById(\"cdhl-cookie-marketing\").checked}));});\n  });\n})();\n</script>";
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const assetJson=async(env,req,assetPath,market)=>{
  const target=new URL(assetPath,req.url);
  const response=await env.ASSETS.fetch(new Request(target,req));
  const type=response.headers.get('content-type')||'';
  if(!response.ok||!type.includes('application/json'))return json({error:'Market configuration unavailable',marketCountry:market},404);
  return response;
};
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
  // Business-account logger: DHL returns a numeric transaction id (text body).
  if(p==='/fragments/guest/api/v2/logger/start_business_transaction'){
    const id=String(Date.now())+String(Math.floor(Math.random()*1e6)).padStart(6,'0');
    return new Response(id,{headers:{'content-type':'application/json','cache-control':'no-store'}});
  }
  if(p==='/fragments/cj-v2/fs/api/regularshipment/v2/notify-issue'){
    if(req.method==='POST')return new Response('true',{headers:{'content-type':'application/json','cache-control':'no-store'}});
    return json({path:'',status:'Bad Request Error'},400);
  }
  if(p==='/utapi'){
    const id=(u.searchParams.get('trackingNumber')||'').trim().toUpperCase();
    if(!/^[A-Z0-9]{8,20}$/.test(id))return json({shipments:[]});
    if(id==='123456789')return json({shipments:[UK_ECOMMERCE],url:UK_ECOMMERCE_URL,firstUrl:UK_ECOMMERCE_URL});
    return json({shipments:[shipment(id)]});
  }
  if(p==='/api/search'){
    if(req.method!=='POST')return json({results:[]},405);
    const body=await req.text();
    const norm=body.replace(/\d{4}-\d{2}-\d{2}/g,'<DATE>');
    if(!globalThis.__searchFx){
      try{const fr=await env.ASSETS.fetch(new Request(new URL('/assets/api/search-fixtures.json',req.url)));globalThis.__searchFx=fr.ok?await fr.json():{};}catch{globalThis.__searchFx={};}
    }
    const hit=globalThis.__searchFx[norm];
    if(hit)return new Response(hit,{headers:{'content-type':'application/json','cache-control':'no-store'}});
    return json({results:[],resultCountEstimate:'0',resultCounts:{sourceResultCounts:[]}});
  }
  if(p==='/global/dhl/news-alerts.gnf.json'){
    u.pathname='/assets/global/dhl/news-alerts.gnf.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  // missing fragments must 404; otherwise Pages answers with the homepage and the tracking app pastes it into the page
  if(p.includes('/tracking-content-injection/')||p.startsWith('/global/')||p.startsWith('/api/csr/'))return new Response('',{status:404});
  if(p.startsWith('/api/i18n/tracktrace-config-general/'))return json(UI);
  if(p.startsWith('/api/i18n/tracktrace-countries/'))return json(COUNTRIES);
  if(p==='/fragments/cj-v2/gaq/api/postalLocation/countries'){
    u.pathname='/assets/fragments/cj-v2/gaq/api/postalLocation/countries.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  const gaqConfig=p.match(/^\/fragments\/cj-v2\/gaq\/api\/configuration\/v2\/(ots|adt)\/([A-Z]{2})(?:\/xbu)?$/i);
  if(gaqConfig){
    const kind=gaqConfig[1].toLowerCase(),cc=gaqConfig[2].toUpperCase();
    return assetJson(env,req,'/assets/fragments/cj-v2/gaq/api/configuration/v2/'+kind+'/'+cc+'.json',cc);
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
  const fsConfig=p.match(/^\/fragments\/cj-v2\/fs\/api\/configuration\/v2\/fs\/([A-Z]{2})$/i);
  if(fsConfig){
    const cc=fsConfig[1].toUpperCase();
    return assetJson(env,req,'/assets/fragments/cj-v2/fs/api/configuration/v2/fs/'+cc+'.json',cc);
  }
  const leadConfig=p.match(/^\/fragments\/cj-v2\/fs\/api\/cj\/admin\/businessLeadConfiguration\/([A-Z]{2})$/i);
  if(leadConfig){
    const cc=leadConfig[1].toUpperCase();
    return assetJson(env,req,'/assets/fragments/cj-v2/fs/api/cj/admin/businessLeadConfiguration/'+cc+'.json',cc);
  }
  if(p.startsWith('/content/')||p.startsWith('/etc/')||p.startsWith('/etc.clientlibs/')){
    u.pathname='/assets'+(p.startsWith('/etc.clientlibs/')?'/etc/clientlibs/'+p.slice('/etc.clientlibs/'.length):p);
    // sized AEM coreimg (image.coreimg.80.284.jpeg) -> unsized copy (image.coreimg.jpeg)
    u.pathname=u.pathname.replace(/\.coreimg\.\d+(?:\.\d+)?\.(jpe?g|png)/,'.coreimg.$1');
    return env.ASSETS.fetch(new Request(u,req));
  }
  if(p.startsWith('/assets/fragments/cj-v2/book-online/assets/')||p.startsWith('/assets/fragments/guest/')){
    const local=await env.ASSETS.fetch(req);
    if(local.ok)return local;
    const origin=new URL(req.url);
    origin.protocol='https:';
    origin.hostname='www.dhl.com';
    origin.pathname=p.replace(/^\/assets/,'');
    return fetch(new Request(origin,req));
  }
  if(p.startsWith('/fragments/')){
    const localPath='/assets'+p;
    u.pathname=localPath;
    const local=await env.ASSETS.fetch(new Request(u,req));
    if(local.ok)return local;
    // The captured guest remote was saved with an underscore in its filename,
    // while DHL's live HTML requests the dot-separated original filename.
    if(p==='/fragments/guest/main.4d5f5ceabe422a19b195.js'){
      const alias=new URL('/assets/fragments/guest/main_4d5f5ceabe422a19b195.js',req.url);
      const response=await env.ASSETS.fetch(new Request(alias,req));
      if(response.ok)return response;
    }
    // DHL requests bundle.<hash>.js; the repo copy is saved as bundle_<hash>.js
    if(p.startsWith('/fragments/cj-v2/fs/assets/js/bundle.')){
      const alias=new URL('/assets'+p.replace('/bundle.','/bundle_'),req.url);
      const response=await env.ASSETS.fetch(new Request(alias,req));
      if(response.ok)return response;
    }
    // DHL loads lazy CSS/JS chunks and some market SVGs only after the page
    // starts. If a captured asset is absent, fetch that exact original path.
    if(p.startsWith('/fragments/guest/')||p.startsWith('/fragments/cj-v2/book-online/assets/')){
      const origin=new URL(req.url);
      origin.protocol='https:';
      origin.hostname='www.dhl.com';
      return fetch(new Request(origin,req));
    }
    return local;
  }
  if(p.startsWith('/logos/')){
    const target=new URL('/assets/cdn.cookielaw.org'+p,req.url);
    const r=await env.ASSETS.fetch(new Request(target,req));
    if(r.ok)return r;
  }
  if(p.startsWith('/bLFIq/')){
    if(req.method!=='GET'&&req.method!=='HEAD')return new Response(null,{status:204});
    const target=new URL('/assets'+p,req.url);
    const as=await env.ASSETS.fetch(new Request(target,req));
    if(as.ok){
      const headers=new Headers(as.headers);
      if(p.endsWith('/RIHwfCSpY'))headers.set('content-type','text/css; charset=utf-8');
      else if(p.endsWith('/OASUzJxA'))headers.set('content-type','application/javascript; charset=utf-8');
      else headers.set('content-type','font/woff2');
      return new Response(as.body,{status:as.status,headers});
    }
  }
  if(p==='/assets/bLFIq/8oIB1/KSSiBv/dFKo/zwh3/LiNi/ZQQ/RIHwfCSpY'){
    const asset=await env.ASSETS.fetch(req);
    const headers=new Headers(asset.headers);
    headers.set('content-type','text/css; charset=utf-8');
    return new Response(asset.body,{status:asset.status,headers});
  }
  const r=await env.ASSETS.fetch(req);
  if(r.ok&&(r.headers.get('content-type')||'').includes('text/html')){
    let html=await r.text();
    html=html.replace(/_coreimg_\d+_\d+_(jpe?g|png)\//g,'_coreimg_$1/');
    if(!html.includes('cdhl-cookie-consent-script')){
      html=html.replace(/<\/body>/i,COOKIE_CONSENT_SCRIPT+'</body>');
      const headers=new Headers(r.headers);
      headers.delete('content-length');headers.delete('content-encoding');headers.delete('etag');
      return new Response(html,{status:r.status,headers});
    }
  }
  // pages ask for sized pictures (image_coreimg_80_1197_jpeg); the copy holds one size (image_coreimg_jpeg)
  const q=p.replace(/_coreimg_\d+_\d+_(jpe?g|png)\//,'_coreimg_$1/');
  if(q===p||(r.ok&&(r.headers.get('content-type')||'').startsWith('image/')))return r;
  u.pathname=q;return env.ASSETS.fetch(new Request(u,req));
}};
