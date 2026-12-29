// Simulated backend for the original tracking app. Same number, same shipment for the day; it advances with real time.
const L=(c,cc)=>({address:{addressLocality:c,countryCode:cc}});
const SZ=L('SHENZHEN','CN'),HK=L('HONG KONG','HK'),DX=L('DUBAI','AE'),AC=L('ACCRA','GH');
const STEPS=[[0,'Shipment picked up',SZ],[9,'Processed at origin facility',SZ],[20,'Export customs cleared',HK],[30,'Departed on flight',HK],[39,'Arrived at transit hub',DX],[52,'Departed transit hub',DX],[63,'Arrived in destination country',AC],[75,'Held for import customs',AC],[99,'Customs cleared',AC],[112,'Out for delivery',AC],[118,'Delivered',AC]];
function shipment(id){
  // Simulated Express shipment (CN -> GH) used for GH####### numbers; same number = same shipment for the day, advancing with real time.
  let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const now=Date.now(),day=864e5,start=Math.floor(now/day)*day-(h%144)*36e5;
  const iso=t=>new Date(t).toISOString().slice(0,19);
  const events=STEPS.filter(s=>start+s[0]*36e5<=now).map(([hr,text,location])=>({timestamp:iso(start+hr*36e5),location,statusCode:text==='Delivered'?'delivered':'transit',status:text,description:text})).reverse();
  if(!events.length)events.push({timestamp:iso(now),location:SZ,statusCode:'pre-transit',status:'Shipment information received',description:'Shipment information received'});
  const s={id,service:'express',origin:SZ,destination:AC,status:events[0],returnFlag:false,details:{product:{productName:'Express Worldwide'},proofOfDeliverySignedAvailable:false,totalNumberOfPieces:1},events};
  if(events[0].statusCode!=='delivered')s.estimatedTimeOfDelivery=iso(start+118*36e5);
  return s;
}
const UI={"error---400":"Sorry, your tracking attempt was not successful. Please check your tracking number. (400)                     ","error---401":"Sorry, your tracking attempt was not successful. Please check your tracking number. (401)","error---404":"Sorry, your tracking attempt was not successful. Please check your tracking number.","error---405":"Sorry, your tracking attempt was not successful. Please check your tracking number. (405)","error---406":"Sorry, your tracking attempt was not successful. Please check your tracking number. (406)","error---429":"Sorry, your tracking attempt was not successful. Please check your tracking number. (429)","error---500":"Sorry, your tracking attempt was not successful. Please check your tracking number. (500)","error---504":"Sorry, your tracking attempt was not successful. Please check your tracking number. (504)","error---copyHandover":"We have identified your tracking request as possibly belonging to %servicename-placeholder% tracking. <br><a href=\"%handover%\" class=\"link link-internal link-red has-icon\" target=\"_blank\">Click here to get to the result</a>","error---copyMultipleNumbers":"We found multiple numbers for your tracking code. Please select your shipment below.","error---copyNoNumber":"Please enter at least one tracking code.","error---copySelectService":"Sorry, your tracking attempt was not successful. Please check your tracking number.","error---copyTooManyNumbers":"Please enter max 10 tracking codes.","error---copyValidation":"The tracking code is invalid. Please check your tracking number.","error---errorLink-voc":"Try a different tracking number","error---zipCodeRequestLimitReached":"Postal code request limit per individual user reached","notifications---zip---copy":"Or proceed without postal code","notifications---zip---headline":"Please enter receiver postal code for more information:","notifications---zip---placeholder":"Enter receiver postal code","service---ecommerce---customerConfirmationNumber":"Customer defined order confirmation number which is usually provided to consumers by webshops as the primary tracking number for CDHL eCommerce's tracking site.","service---ecommerce---ecommerceNumber":"Automatically created by CDHL eCommerce as an internal unique package identifier.","service---ecommerce---localTrackingNumber":"This is the tracking number of the delivery service provider. Here you can either find a link to the tracking site of the delivery service provider, or you can copy this tracking number to the website of your local delivery service provider (usually the public post) for possible additional tracking events.","ui---copyClose":"Close","ui---copyHidedetails":"Hide details","ui---copyPiece":"Piece ID","ui---copyPieces":"Piece IDs","ui---copyPrint":"Print","ui---copyShowdetails":"Show details","ui---labels---Departure Date":"Departure Date","ui---labels---ETA":"Estimated Delivery","ui---labels---ETD":"Estimated Time of Departure","ui---labels---Estimated Vessel Arrival":"Estimated Vessel Arrival","ui---labels---Estimated Vessel Departure":"Estimated Vessel Departure","ui---labels---Flight Number":"Flight Number","ui---labels---From":"From","ui---labels---Housebill":"Housebill","ui---labels---Location":"Location","ui---labels---POD Date":"Delivery Date / Time","ui---labels---POD Name":"Signed for by","ui---labels---To":"To","ui---labels---Total Weight kg":"Total Weight (kg)","ui---labels---a11yTrackingResultsContainerH2":"Tracking Results\n","ui---labels---airportOfDeparture":"airport Of Departure","ui---labels---airportOfDestination":"airport Of Destination","ui---labels---allShipmentUpdates":"All Shipment Updates","ui---labels---authenticateYourselfToViewMoreDetails":"Authenticate Yourself to View More Details","ui---labels---bluedart":"Blue Dart Express Limited","ui---labels---cargoDetails":"Cargo Details","ui---labels---cashOnDelivery":"CashOnDelivery","ui---labels---closeModal":"Close Modal","ui---labels---code":"Tracking Code","ui---labels---consignmentId":"Domestic Consignment ID","ui---labels---contact-voc":"Contact","ui---labels---contactCustomerService":"Customer Service","ui---labels---contactCustomerServiceExternalProvider":"If more information is needed, please contact:","ui---labels---containernumber":"Container Number","ui---labels---continueButtonCopy":"Continue","ui---labels---customerConfirmationNumber":"Customer Confirmation Number","ui---labels---customerReference":"Customer Reference Number","ui---labels---decContactCustomerServiceForMoreInformation":"Contact Customer service for more information","ui---labels---decContactYourShipperForMoreInformation":"Contact your shipper for more information","ui---labels---decGetMoreDetailsFromOurPartnerProvider":"Get more details from our partner","ui---labels---decGetMoreDetailsFromProvider":"Get more details from","ui---labels---decGetMoreDetailsFromShipper":"Get more details from your shipper","ui---labels---decVisitDhlEcommerceWebTrackForMoreDetails":"Visit CDHL eCommerce Web track for more details","ui---labels---destination":"Destination","ui---labels---destinationCityName":"Destination City Name","ui---labels---destinationPlaceholder":"Destination","ui---labels---detailLink":"Detailed Tracking Results","ui---labels---dgf":"CDHL Global Forwarding","ui---labels---dgf:airportOfDeparture":"Airport of Departure","ui---labels---dgf:airportOfDestination":"Airport of Destination","ui---labels---dgf:estimatedArrivalDate":"Estimated Arrival Date","ui---labels---dgf:estimatedDepartureDate":"Estimated Departure Date","ui---labels---dgf:placeOfAcceptance":"Place of Acceptance","ui---labels---dgf:placeOfDelivery":"Place of Delivery","ui---labels---dgf:portOfLoading":"Port of Loading","ui---labels---dgf:portOfUnloading":"Port of Unloading","ui---labels---dgf:vesselName":"Vessel Name","ui---labels---dgf:vesselNumber":"Vessel Number","ui---labels---dgf:voyageFlightNumber":"Voyage Flight Number","ui---labels---domesticid":"Customer Confirmation Number","ui---labels---doveButtonAriaLabel":"View more details","ui---labels---doveHeadline":"View more delivery details","ui---labels---doveInfoText":"The following information is available now:","ui---labels---doveText":"Confirm the contact information linked to this shipment to view more details.","ui---labels---dpi ":"Deutsche Post International","ui---labels---dsc":"CDHL Supply Chain","ui---labels---dspNumber":"Local Tracking Number","ui---labels---ecommerce":"CDHL eCommerce","ui---labels---ecommerce-americas":"CDHL eCommerce","ui---labels---ecommerce-apac":"CDHL eCommerce","ui---labels---ecommerce-europe":"CDHL eCommerce","ui---labels---ecommerce-iberia":"CDHL eCommerce Iberia","ui---labels---ecommerce-ppl":"CDHL eCommerce CZ  (PPL CZ)","ui---labels---ecommerce-tr":"ecommerce-tr","ui---labels---estimatedArrivalDate":"estimated Arrival Date","ui---labels---estimatedDepartureDate":"estimated Departure Date","ui---labels---eta":"Estimated Delivery Date","ui---labels---eventLog":"Event Log","ui---labels---eventNextStep":"Next Step","ui---labels---eventRemark":"Further Detail","ui---labels---expectedDelivery":"Expected Delivery","ui---labels---express":"CDHL Express","ui---labels---express-acs":"CDHL Express ACS","ui---labels---findContactButtonLabel":"Find Contact","ui---labels---freight":"CDHL Freight","ui---labels---go-to":"Go to {BU}","ui---labels---goToServicePoint":"Go to Servicepoint","ui---labels---grossweight":"Gross weight (kg)","ui---labels---helpfulcopy":"To protect your privacy, the Proof of Delivery is available after validation","ui---labels---kycUploadText":"KYC Upload","ui---labels---lastUpdated":"Last Update","ui---labels---loadingmeters":"Loading meters","ui---labels---localTime":"Local time","ui---labels---location":"Location","ui---labels---mailIdentifier":"eCommerce Number","ui---labels---masterbill":"Masterbill","ui---labels---masterdetails":"Masterdetails","ui---labels---more":"More","ui---labels---moreResults":"For more results, please track your shipment ","ui---labels---moreResultsLink":"here","ui---labels---moreshipmentdetails":"More Shipment Details","ui---labels---noTime":"no time given","ui---labels---ok":"OK","ui---labels---orderCode":"Order Code","ui---labels---origin":"Origin","ui---labels---originCityName":"Origin City Name","ui---labels---package":"Package","ui---labels---packages":"Packages","ui---labels---parcel-cz":"PPL CZ","ui---labels---parcel-de":"CDHL Parcel","ui---labels---parcel-nl":"CDHL eCommerce","ui---labels---parcel-pl":"CDHL eCommerce","ui---labels---parcel-uk":"CDHL eCommerce","ui---labels---pickupDate":"Pickup Date","ui---labels---piece":"Piece ID","ui---labels---pieces":"Piece IDs","ui---labels---placeOfAcceptance":"place Of Acceptance","ui---labels---portOfLoading":"port Of Loading","ui---labels---portOfUnloading":"port Of Unloading","ui---labels---post-de":"Deutsche Post","ui---labels---postCodeError":"Please enter receiver postal code","ui---labels---productName":"Service","ui---labels---productdescription":"This shipment is handled by","ui---labels---proofOfDelivery":"Get Proof of Delivery","ui---labels---proofOfDeliveryHeadline":"Proof of delivery","ui---labels---proofOfDeliveryText":"Get a document confirming that your shipment was delivered.","ui---labels---receiver":"Receiver","ui---labels---reference":"Reference","ui---labels---rerouteServiceLinkLabel":"Not at home? Select delivery options here","ui---labels---returnShipment":"Return Shipment","ui---labels---sameday":"CDHL SameDay","ui---labels---searchPieceIDs":"Search PieceIDs","ui---labels---sender":"Sender","ui---labels---serviceArea":"Service Area","ui---labels---servicePoint":"Service Point","ui---labels---shipment-id":"Shipment ID","ui---labels---shipmentDetails":"Shipment Details","ui---labels---shipmentNotifications":"Sign up for shipment notifications","ui---labels---shipmentNotificationsButtonCopy":"Set notifications","ui---labels---shipmentNotificationsHeadline":"Stay updated on your shipment","ui---labels---shipmentNotificationsText":"Get notified when your shipment status changes.","ui---labels---shipmentReference":"Shipper reference","ui---labels---shipmentTimeline":"Shipment Timeline","ui---labels---showTotalPieceIDs":"Show {{Available}} PieceIDs","ui---labels---showingXofYPieceIDsstring":"Showing {{Current}} of {{Available}} Piece IDs","ui---labels---signatoryName":"Signatory Name","ui---labels---smartposti":"SmartPosti","ui---labels---status":"Status","ui---labels---statusUpdate":"Status Update","ui---labels---svb":"Deutsche Post","ui---labels---taxAndDuty":"Please pay your duty and taxes here","ui---labels---theShipmentIsReadyForCollectionAt":"The shipment is ready for collection at this servicepoint","ui---labels---time":"Time","ui---labels---totalpieces":"Total Pieces","ui---labels---trackingButtonLabel":"Track","ui---labels---trackingErrorText":"Please enter your tracking number(s)","ui---labels---trackingHeadline":"Track your shipment","ui---labels---trackingInputText":"Enter your tracking number(s)","ui---labels---trackingReferenceTrackingText":"CDHL Express Reference Tracking","ui---labels---vesselName":"Vessel Name","ui---labels---volume":"Volume","ui---labels---volumne":"Volume","ui---labels---voyageFlightNumber":"voyage Flight Number","ui---labels---waybillnumber":"Waybill Number","ui---labels---webPODcopy":"Electronic Proof of Delivery","ui---labels---weight":"Weight","ui---labels---youreAuthenticated":"You're authenticated"};
const COUNTRIES={"ad":"Andorra","ae":"United Arab Emirates","af":"Afghanistan","ag":"Antigua and Barbuda","ai":"Anguilla","al":"Albania","am":"Armenia","ao":"Angola","ar":"Argentina","as":"American Samoa","at":"Austria","au":"Australia","aw":"Aruba","az":"Azerbaijan","ba":"Bosnia and Herzegovina","bb":"Barbados","bd":"Bangladesh","be":"Belgium","bf":"Burkina Faso","bg":"Bulgaria","bh":"Bahrain","bi":"Burundi","bj":"Benin","bl":"St. Barthélemy","bm":"Bermuda","bn":"Brunei","bo":"Bolivia","br":"Brazil","bs":"Bahamas","bt":"Bhutan","bw":"Botswana","by":"Belarus","bz":"Belize","ca":"Canada","cd":"Congo, The Democratic Republic of","cf":"Central African Republic","cg":"Congo","ch":"Switzerland","ci":"Ivory Coast","cj":"Channel Islands","ck":"Cook Islands","cl":"Chile","cm":"Cameroon","cn":"China, People's Republic","co":"Colombia","cr":"Costa Rica","cu":"Cuba","cv":"Cape Verde","cw":"Netherlands Antilles","cy":"Cyprus","cz":"Czech Republic","de":"Germany","dj":"Djibouti","dk":"Denmark","dm":"Dominica","do":"Dominican Republic","dz":"Algeria","ec":"Ecuador","ee":"Estonia","eg":"Egypt","er":"Eritrea","es":"Spain","et":"Ethiopia","fi":"Finland","fj":"Fiji","fk":"Falkland Islands","fo":"Faroe Islands","fr":"France","ga":"Gabon","gb":"United Kingdom","ge":"Georgia","gf":"Guiana (French)","gg":"Guernsey","gh":"Ghana","gi":"Gibraltar","gl":"Greenland","global":"Global","gm":"Gambia","gn":"Guinea Republic","gp":"Guadeloupe","gq":"Guinea-Equatorial","gr":"Greece","gt":"Guatemala","gu":"Guam","gw":"Guinea-Bissau","gy":"Guyana","hk":"Hong Kong, SAR China","hn":"Honduras","hr":"Croatia","ht":"Haiti","hu":"Hungary","ic":"Canary Islands","id":"Indonesia","ie":"Ireland, Republic of","il":"Israel","in":"India","iq":"Iraq","ir":"Iran","is":"Iceland","it":"Italy","je":"Jersey","jm":"Jamaica","jo":"Jordan","jp":"Japan","ke":"Kenya","kg":"Kyrgyzstan","kh":"Cambodia","ki":"Kiribati","km":"Comoros","kn":"St. Kitts and Nevis","kp":"Korea, The D.P.R of","kr":"Korea, Republic of","kv":"Kosovo","kw":"Kuwait","ky":"Cayman Islands","kz":"Kazakhstan","la":"Laos","lb":"Lebanon","lc":"St. Lucia","li":"Liechtenstein","lk":"Sri Lanka","lr":"Liberia","ls":"Lesotho","lt":"Lithuania","lu":"Luxembourg","lv":"Latvia","ly":"Libya","ma":"Morocco","mc":"Monaco","md":"Moldova, Republic of","me":"Montenegro","mf":"St. Maarten","mg":"Madagascar","mh":"Marshall Islands","mk":"Macedonia, Republic of","ml":"Mali","mm":"Myanmar","mn":"Mongolia","mo":"Macau, SAR China","mp":"Northern Mariana Islands","mq":"Martinique","mr":"Mauritania","ms":"Montserrat","mt":"Malta","mu":"Mauritius","mv":"Maldives","mw":"Malawi","mx":"Mexico","my":"Malaysia","mz":"Mozambique","na":"Namibia","nc":"New Caledonia","ne":"Niger","ng":"Nigeria","ni":"Nicaragua","nl":"Netherlands","no":"Norway","np":"Nepal","nr":"Nauru","nu":"Niue","nz":"New Zealand","om":"Oman","pa":"Panama","pe":"Peru","pf":"French Polynesia","pg":"Papua New Guinea","ph":"Philippines","pk":"Pakistan","pl":"Poland","pr":"Puerto Rico","pt":"Portugal","py":"Paraguay","qa":"Qatar","re":"Réunion","ro":"Romania","rs":"Serbia","ru":"Russian Federation","rw":"Rwanda","sa":"Saudi Arabia","sb":"Solomon Islands","sc":"Seychelles","sd":"Sudan","se":"Sweden","sg":"Singapore","sh":"St. Helena","si":"Slovenia","sk":"Slovakia","sl":"Sierra Leone","sn":"Senegal","so":"Somalia","sp":"Saipan","sq":"St. John","sr":"Suriname","ss":"South Sudan","st":"Sao Tome and Principe","sv":"El Salvador","sx":"St. Croix","sy":"Syria","sz":"Swaziland","ta":"Tortola","tc":"Turks and Caicos Islands","td":"Chad","tg":"Togo","th":"Thailand","ti":"Tahiti","tj":"Tajikistan","tl":"East Timor","tn":"Tunisia","to":"Tonga","tq":"St. Thomas","tr":"Turkey","tt":"Trinidad and Tobago","tv":"Tuvalu","tw":"Taiwan, China","tz":"Tanzania","ua":"Ukraine","ug":"Uganda","us":"United States of America","ut":"St. Eustatius","uy":"Uruguay","vc":"Caribbean","ve":"Venezuela","vg":"Virgin Islands (British)","vi":"Virgin Islands (US)","vn":"Vietnam","vu":"Vanuatu","wg":"Grenada","ws":"Samoa","xb":"Bonaire","ye":"Yemen","yt":"Mayotte","za":"South Africa","zm":"Zambia","zu":"Uzbekistan","zw":"Zimbabwe"};
const PAYMENT_ICONS=[{"description":"Visa_MasterCard_Amex","imageData":"/9j/4AAQSkZJRgABAQEAkACQAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAEAAAAAAAD/2wBDAAIBAQIBAQICAgICAgICAwUDAwMDAwYEBAMFBwYHBwcGBwcICQsJCAgKCAcHCg0KCgsMDAwMBwkODw0MDgsMDAz/2wBDAQICAgMDAwYDAwYMCAcIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAz/wAARCAAvAM8DASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD9+WcKeSv4mgSK/AZc+ma+fP2s/wDgl/8ABL9tOLULjxr4G01vEN+pz4h0xRY6uknkeRHK1xHgzGNAmxJxJGPLTKEDFfgl+0r4I1H/AIJK/wDBTnU9P8Ca5d6jc/DHWbPUdJu7vdC9zDNbQ3QtrjyWQyI0M5t5thQSqZPlQPtH6FwZwPh+I1VoYbEuFeEHPklT912srKan5rePXZnjZjmdTB2lOCcW7XT1+636n9OJ4pplDHggn614d/wUZ/aef9jz9iPx/wDECBpRqmlaWYNKMcUcxW/uGW3tXKOyqyJNLG7jk+WjkKxG0/jj/wAG4v7JVr8ev20L7xvq+nrfaH8KLFNRhEhheIapOzR2e+KRWZgiJczIybTHNbwtuGAG5Mj4KeOyXF55Xrezp0LJe7fnk/s3urauKvrvtoXisz9liaeGjHmlLztZd9n5n7/mQZAyOKUEDnIFfzX/ALDJn/bZ/wCC0fhLxDaxx+HpPE/xDuPHBt5JDci1SC4m1Z7beFXexSFog+1RkgkAcV6z/wAFf/8AgqF8U/2hv2tfGnwd8J+Kr3wr8PdI1hvCn9nrcwaONTuIzJZ3b3t20gBtpJZJ12ySpb+SkLSRq6s1fVVfB3GrNKWV068eZ0lVm5Kyppu1nZy5mntte3Q4I8R0/YyrSg7c3KrO9+vlY/fVZl3feX86dnvjrX4Ea/8A8GyP7Quj+Hb2+tdc+F2r3FrbyTRWNpq92Li9dVJEMZmtY4g7kBQZHRMkbmUZI/ajx/8AETQP2Iv2TrnX/FGu6xqeifDjw+n2nUdUvI59U1cwQrGm+WRo0mvLhwqjJXzZpQBgsK+P4j4cy7BzowyrGrFSqNpqMHFp6W3bve+noehg8dVqczr03BJXu3f9D04yqOCVz6Z5pxP4V/Iz8X/i94l+PnxL1nxj4x1i81/xLr9wbq/v7pgXmfAAAAAVEVQqIiAIiKqqFVQB/Th/wTR+L0Hxy/YB+EXiWHVrzXZ7jwxZ2l9fXZlae4vraIW14ZGk+d2FzDMC5zvI3AsCCff498MMRwxg8Pi61ZVPaaNKLSjK17Xu731tottjmyrO442pKmo8ttVre69LaHvA6V4B/wAFYv8AlFl+0t/2SrxR/wCmi6r3+vAP+CsP/KLL9pb/ALJV4o/9NF1X5ee8fxCCuw+Enwb1b4u60bbT49sMYzNO3CRD3P8AKuShUyyKo/iOK+7fgF4Et/APwv0u2iRRNcQrcTuBy7OA3P0BA/CvGzvM3g6ScF70tF/mftvgZ4XU+NM7lQxcnHD0Y807bvWyin0v37I820n9g/SoLMC81i6kuCOTHEAoPtnmm+Hv+CZHiT4o+PbHRfCV/a3JvZQskt4fJS0T++55AHbHUnA7178O+TzX1V+zb4Nh8KfDm1uRGPtWoj7RK3c/3R+A/nX5HxR4gY7KMK68Jc05O0U1pfu/Q/s3izwA4GhlvsqOE5JvSMlKV0+7u2n56HlHgL/g2+8L22hR/wDCSfEHWLnUmX959htI0hRsdtxJIz6145+15/wQB8V/CHwte+IPh3rZ8aWlhG002mzQeTf7AMkxgZWQj+7wTjjJ4r9cPhX4hk8Q+D4JJmLTQkxOx6tjofyro6/DMH408U4fF+2rVvaRvrFxVmu2iTXyZ/N2aeGOTQU8IqXLKN1zJu9++r1P5X7q2e0uXjlR45I2KsrDBUjqCK/Xf/gyt/5Sm+Ps/wDRKtR/9O+j18tf8F1v2ctN+Bn7Yo1TR4IrWw8bWK6s0MYCpHPvZJcAdNzLu/4FX1N/wZW5/wCHpnj49f8Ai1Wof+nfR6/tHIM5pZrltHMKKtGpFO3buvk7o/mfN8ungMZUwk3dwdr9+z+aP6Nv2ofGmq/D74OX+qaNdmyv4ZYFSXy0k2hpFVvlcEdCe1fMkn7VXxIjtN48St/4A23/AMar6I/bJ0+51b4D6lDaxmWd57cgbgqqolVmZmYhVRVBZmYhVVSSQATXyfdfCPxVbLBDJZ2O65tDept1W1cfZwrN57ESELFtVv3jYTOBuyQD+scLUsBLCN4pQcuZ/Fa9rLv0Pw/jrE5nDMFHBSmo8q+Fu123267DfEP7afxSsQ3leKnXH/UPtD/OKuH8Rf8ABQb4xWO7yvGTrj/qGWR/nFVrWfhLreqwXMkEvh2RLVPNmdfEenlYULqgZj5/yje6Lk8ZZR1Irjtd/Zo8YambNYYNAdtTmFtaL/wkWmg3UpEbCNAZ/mYiWIgLkkSIRwwz9th8PkK+ONL58p+dV8bxG/gnW+Tl6dzM8Q/8FN/jpYlvK8cumP8AqEWB/nBX6H/8E9Pix4g+Nn7InhTxP4o1BtV17UWvRc3Pkxw+b5d5PEnyRqqDCIo4UZxk85Nflz4y/Zj8YQw28hh8PtFewm6jlTxJpjxCHe6eezC4KpF5iGLzHKoZSse7e6qf0n/4JRRmP9grwQrjDK+ogj3/ALRua8PjnDZZHLIVMDGmpc6TcEr25ZaNrzX4H1nhpjc3qZvOlmM6jj7NtKbdr3jqk+tmfRZ/nX4i/wDB1D8Jf7F/aD+Fvjn+0PM/4STw/daJ9h8jH2f7BcibzfM3fN5n9o7du0bfJzlt+F/bpjn8a+Cv+Djr4Pv8TP8AgmrqWsR3j2zeAte0/XjAtv5pvgzvYGPO4eWFF6ZS2G4h24G7cvheF2bLL+J8JVk/dlLkf/b65ez6tP5bo/Yc8w/tcFUS3Sv92p+ZH/BSD/goDpfx/wD2Ev2Yvhd4Yu7pbLwn4WgufEVrKtu2NQtYzpkAYozyRsogu5QjFN8N7buy5ICfoV8APhRJ/wAEyf8AggN4wv8AXLm/8G+Mdd8Nahrd3cW7Xcd5YatqUIttPTbsWW3uE3WELgKoimR2LYBkr8qP+CTv7GJ/bm/bc8LeEbuBZvDOmE674l3EYbTrZ03xECSN8TyPDb7oyXT7R5m0hGr9X/8Ag5k+Mk3w+/YI0vwpZ6nYW1x478SWtpdWMjRm5vLC3SS5keND822O4istzqPl8xFJHmAH9h41wuCoY/LuC8vleEqvtar0v70rpN66qPNutuXofN5bKpKjWzGruo8sfut/XzPjv/g2A+D8/i39s7xd4xm0e0vtK8H+GHtkv5lid9Mv7y4iEJiDHzFd7eC9Qug4TerECQBvS/8Agsp/wQk8TeIPibrfxb+Cen3PiKPxFcXOreJfDXnBry3um3TTXNpvOZklbeTbgmRZGAiDo4jh3f8Agg78PPEPwi/4JX/Hr4m+E9G1ofEDX11EeHyLJ7gaodP09msjbQFSJz9snuo/kDB3QpyUIrwHSv8Ag5V/aQ8C6bHousaD8ONR1TSh9kvLnVNEvIL2aVDtczJDdRRpJkHcqRoAc/KOlLFVuIMZxnjMy4blFqjy0nGUkuaKjrdN6rmT1TTTt5jpxwlPLqdHFp+9eSaW2v8AkZf/AATh/wCC1HxT/Yg+IehfDP4kzyap8OdK1KHRdTtNftpxqng63jd4JRCyqZgICVLW0kchC2wijEJJNfU3/Bzx+2Enhv4Z+E/gnpdzPHqXiaRPEmuiOWSNRYRO8dtC67NkqzXCvJxJmNrFSVPmKR8e/sC/8E8/iN/wVP8A2u3+JnjHw1dWPw217xBN4j8SatJby21hqqyXM0s1nZEyJJIJJY5LcvC7G3ByzbgqvyPxg8QeIv8Agst/wVdaw0jUJWtPGWuHSNDlZW2aTodtvInWCeYYKWsct1JCrp5kzzbQGkC17dbIshq8VUszioQ+q03VxPK/cjNfCtPtJqUmuvKu+vNDFYqOBdFttTajC+7XX5dF6s7r4h/D3wFoP/BBzwxpun/ELwFL8RP+E1Tx1rXh2TxNY3OqpFPHJp8cNtbwFpFb7ObKeSGQhk23BcqyCIff3/Bsz8ZJfHv7Bmq+F7zVLG6uPAniW5tbSwjaMXFjY3Ecd1G0iL8+2S5kvNruPm2OoJEeB81/Gj/g171L4Y/B7xV4l0r4uXXinVPD+j3epWejWfgphcatNDA8iWse28dt8rKEG1GOWGFY8Gp/wau/Fk6P+0H8U/Aw0/zP+Ej8P2ut/bvPx9n+wXJh8ry9vzeZ/aO7duG3ycYbflfnuKa2U5twjjqmW4r28oVlWd4OHLzuziubWyTdnr2OvARr4fH0lWhyXjy73vZb6edj9u68A/4Kxf8AKLL9pb/slXij/wBNF1Xv9eAf8FYf+UWX7S3/AGSrxR/6aLqv5nPuD+Ie3fypoz/dYH9a+/PhB4mg8V/DfRru3YMv2ZImGfusihWH5ivgHbXpvwH/AGjb/wCD148Dob3SrggvAWwUP95T2P6GvCz/AC2eLor2fxR1R++/R98TcHwhnk3mV1QrxUZSWvK07ptbtbp27n2r0+hr61/Z/wDEkPiT4YacY2Be1j8iVB/Cy/8A1sV+fWlftfeCNStRJJfy2j45jkhJI/IEVpfD/wD4KkaZ8CfHVnc6ZpM3iLR3mU6hbSyeQJkHdOp3DsTwehr8X4v4KzDNsJ7HD037SLur6J6bXeh/bvF/i3wYst+srMKcraxUWpSflZXa+a0P2W+DejyaT4KhMoKtcMZQD2B6V1dfG/w9/wCC6X7P3ivQIZ77W9U8OXO0B7O806R2jPoGjDKQPXj6V49+13/wcFeF9H8L3ulfCTT73VtanQxx6tqEPkWtqTxvWMnc5HbOB61+B4Tww4mxWM+rfVJRu9XJNRXnzPS3pc/mHN+Psnk542VeL5ruyd36WWp89f8ABwj8X9O8f/td6ToVhKkz+D9HW0u2U52zySNKU+oVlz75r6F/4MrT/wAbS/Hx7f8ACqtQ/wDTvo9fk74+1nWvEnjHUdR8QyXk2tahM1zdyXYKzO7/ADlmB55yCPYjHFfrH/wZWjP/AAVN8fen/CqtR/8ATvo9f3Jw1kscoyqhlsXf2cUr93u3822fyxnmZPMMdUxjVud3t2XRfcf0RftoeMLLwJ+z/q+o6hY3OoWaTWyS20N4bR5ladFaMyBWIR1JRwBlkZlyM5HyL8KP2hdMvL6znsPAt9fXWgW0JeG31tlidTqHmoiRiFpGU3lzBtTcz/uogWI80yfRn/BUS8+wfsbeIJecpc2X/pTHX5t/C/41W3gObVPtdk+pW2qWaWrxrLEhUrdQXKtiWKWNxut1Uo6MrKzAiv23hPJYYvKp1FFylzW+Jrt2a6Nn8+ce55Uwed06bmox5E72TfW26btdI+j7Tx/e+CbP/hGLPw/43nutSTbY6JN4naeW1lhniuxIbKC2S4hbdGGyfLdo3dkYZ8xVuPibdWqapJD4D12PTpLe+vdU/wCKmtha3tndWNpcz2pnNkfMZrS2hkIikN2QZZC7NvceI6x+1lY3+tXGoTeGbee4Fv5dus08T20sq2r20EtzamH7LL9nVh5KxQwhQMN5hJNN1j9trQdQ0dxqHgK1l1i4tjbXOp2d5BZzNG2kHSnjjVbUiKHyyZViX5FlwR8o2V7UuG8U3f6vdtXfvP4n/wBv7W679bdD5enxPhUuV4myTSXur4Vr/Jvd7beelzvfiJBd+MdB1ODxD8FvE7X0mjpq0l7/AG+1o2gwRSX09xKHuLN5LdLiY3zlL2WQyHZ5ZOyMr9p/8EzPCuqeCf2KvB+na1p97pepQSag0treW0ltNFvv7h13RyKrLlWBGQMggjgivzJ8Rft8WCX/AIcmi8GWSr4ds7zTwvk6UgnguYb6NwRHpyKMG9ZvKKtA2wF4Xdmc/pJ/wSo12PxP+wr4S1KC3W1hvbzVp0hVY1EQfVbtgoEaRxjGcYRETj5UUYUeDxdluNwmWRVemoxc19pvW0u8nbTV2Su3rsfW8BZngsZnEnQqOc1Ta2S0vF9Iq+uiu9LeZ9HUhUMOQDS0V+Zn7SIsaqeFA+goZQ3UA/WlooFZCBQowAAKTyk/ur+VOooCyEVQo4AH0oEaqchQD9KWigLICM0ioq9AB9BS0UDsFeAf8FYv+UWX7S3/AGSrxR/6aLqvf6KAP4A6+u/2TP2/Ph/+z58BU8Maz8KfBvijWEmS4/tPU/C2l6lOXOq2csv725heQqdPjvYFXO1XnVwAVBH9oNFAH8mfhb/gp3+y3o3iTR5T8C9FTR7KS52WMvg/R7l7CN4GiA86SNmuXLMZA1wJBG2MLgDFjwt/wVv/AGftWgsT43+EFn4oXR/DLeH9Ktbvwvoxj06NLuWRVDJApYzQOilwFaFoiYynmOT/AFiUUAfx8+G/+CjHwR1CO0GtfCbw3Z2Wlarpsv2Cy8F6LIdYsIIbJHgluGhEsbiWG6lLqd0/n7ZCw4rS17/gph8D28eaJFZfCXwq2ip9r/tfUpPh/oKXNzOdHgtbO6jthB5SiK8SW5aAERybxuDciv69KKAP4XP23fjlpf7SX7VHjDxtotnLp+k67cxyWsEsMcDRpHBHEP3cYEaZ2ZCoNqggDgV+kv8AwZU/8pTfH3/ZKtR/9O+j1/T9RQB88f8ABQj4Q+OPjZ+zh4p8P+G7Kz1e7vJbA6fZROlvM3l3AeZ3lmkWPGzaAgAI8tm3N5gSP88l/wCCYv7Qaj/kn8n/AIOdO/8Aj9fskFOORnNG0k+gr63I+M8bleHeHw8YtN395O99OzR8HxF4fZfnOJWKxU5qSVtGrWu31TPxpn/4Jf8A7Qkg4+H8h/7jWnf/AB+sq+/4JW/tEz52/DyQ5/6jem//AB+v2sI+tIQSen617cfFHNl9iH3S/wDkj59+DWTP/l5U++P/AMifhrqn/BJH9pG5yE+G8jE/9R3Tf/kiv1N/4JlfB3xP8AP2J/B3hLxhpv8AZHiHSmvjdWhuIp/K8y+uJU+eJmQ5jdDwxxnBwQRXvmDnpmlK9OPwrxuIeNsdnGGjhsTGKipKXupp3Sa6t9z6Dhfw9y/IsVLF4ScnKScfeaas2n0S7H//2Q=="},{"description":"VisaElectron_Maestro","imageData":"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"}];
const LOCATOR_WALK="https://locator.dhl.com/results?data=Y2xpZW50QXBwQ29kZT1nc3BsJnNlcnZpY2VQb2ludFJlc3VsdHM9NTAmbWF4RGlzdGFuY2U9MjAmbGFuZ3VhZ2U9ZW4mcmVzdWx0VW9tPWttJmNvdW50cnlDb2RlPUZSJmFkZHJlc3M9NzUwMDEgUEFSSVMmd2VpZ2h0PTIuMCZsZW5ndGg9MzAuMCZ3aWR0aD0yMC4wJmhlaWdodD0xMC4wJndlaWdodFVvbT1rZyZkaW1lbnNpb25zVW9tPWNtJmNhcGFiaWxpdHk9ODEsODIsNzQsNzUsNzY=";
const LOCATOR_SERVICEPOINT="https://locator.dhl.com/results?data=Y2xpZW50QXBwQ29kZT1nc3BsJnNlcnZpY2VQb2ludFJlc3VsdHM9NTAmbWF4RGlzdGFuY2U9MjAmbGFuZ3VhZ2U9ZW4mcmVzdWx0VW9tPWttJmNvdW50cnlDb2RlPUZSJmFkZHJlc3M9NzUwMDEgUEFSSVMmd2VpZ2h0PTIuMCZsZW5ndGg9MzAuMCZ3aWR0aD0yMC4wJmhlaWdodD0xMC4wJndlaWdodFVvbT1rZyZkaW1lbnNpb25zVW9tPWNtJmNhcGFiaWxpdHk9ODgsNzM=";
const COOKIE_CONSENT_SCRIPT = "<script id=\"cdhl-cookie-consent-script\">\n(function(){\n  var key = \"cdhl-cookie-consent-v1\";\n  try { if (localStorage.getItem(key)) return; } catch(e) {}\n  var locale = (location.pathname.match(/^\\/([a-z]{2}-[a-z]{2})\\//) || [])[1] || \"fr-en\";\n  var root = document.createElement(\"div\");\n  root.id = \"cdhl-cookie-consent\";\n  var style = document.createElement(\"style\");\n  style.textContent = \"#cdhl-cookie-consent{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:flex-end;font-family:Arial,sans-serif;color:#fff}#cdhl-cookie-consent .cdhl-cookie-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.46)}#cdhl-cookie-consent .cdhl-cookie-panel{position:relative;box-sizing:border-box;width:100%;background:#2d2d2d;border:1px solid #777;padding:24px 30px;display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:28px}#cdhl-cookie-consent .cdhl-cookie-title{font-size:18px;font-weight:700;margin:0 0 12px}#cdhl-cookie-consent .cdhl-cookie-copy{font-size:13px;line-height:1.5;max-width:700px}#cdhl-cookie-consent a{color:#fff;text-decoration:underline;margin-right:8px}#cdhl-cookie-consent .cdhl-cookie-actions{display:flex;flex-direction:column;gap:10px;justify-content:center}#cdhl-cookie-consent button{border:0;background:#d40511;color:#fff;font-size:13px;font-weight:700;min-height:44px;padding:10px 12px;cursor:pointer}#cdhl-cookie-consent button:hover{background:#a9000a}#cdhl-cookie-consent .cdhl-cookie-settings{margin-top:12px;font-size:13px}#cdhl-cookie-consent .cdhl-cookie-settings label{display:block;margin:10px 0}#cdhl-cookie-consent .cdhl-cookie-settings input{margin-right:8px}@media(max-width:700px){#cdhl-cookie-consent .cdhl-cookie-panel{grid-template-columns:1fr;padding:18px;gap:16px}#cdhl-cookie-consent .cdhl-cookie-actions{display:grid;grid-template-columns:1fr}#cdhl-cookie-consent .cdhl-cookie-title{font-size:16px}}@media(min-width:1150px){#cdhl-cookie-consent .cdhl-cookie-panel{grid-template-columns:minmax(0,1fr) 420px}#cdhl-cookie-consent .cdhl-cookie-actions{flex-direction:row;align-items:center;gap:12px}#cdhl-cookie-consent .cdhl-cookie-actions button{flex:1;min-width:0}}\";\n  document.head.appendChild(style);\n  root.innerHTML = '<div class=\"cdhl-cookie-backdrop\"></div><section class=\"cdhl-cookie-panel\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"cdhl-cookie-title\"><div><h2 id=\"cdhl-cookie-title\" class=\"cdhl-cookie-title\">Consent for Data Processing</h2><div class=\"cdhl-cookie-copy\">This website uses cookies and similar technologies (hereinafter &quot;Technologies&quot;) that enable us to provide an optimized online experience and tailor content to your interests. By clicking &quot;Accept all&quot;, you consent that these Technologies may be stored and read on your device. This includes the creation of profiles to make our services as easy to use and as customer-specific as possible and to support our marketing activities. In addition, you consent to the sharing of data among CDHL Group companies and, where applicable, its transfer to countries without an equivalent level of data protection to the European Union. For more information and the option to withdraw or adjust your consent, please refer to &quot;Consent Settings&quot; at the bottom of the website.<br><a href=\"/' + locale + '/home/footer/privacy-notice.html\">Privacy notice</a><a href=\"/' + locale + '/home/footer/legal-notice.html\">Legal Notice</a></div></div><div class=\"cdhl-cookie-actions\"><button type=\"button\" data-choice=\"settings\">Consent Settings</button><button type=\"button\" data-choice=\"necessary\">Strictly Necessary Only</button><button type=\"button\" data-choice=\"all\">Accept All</button></div></section>';\n  document.body.appendChild(root);\n  function save(value){try{localStorage.setItem(key,value);}catch(e){}root.remove();}\n  root.querySelector('[data-choice=\"necessary\"]').addEventListener(\"click\",function(){save(\"necessary\");});\n  root.querySelector('[data-choice=\"all\"]').addEventListener(\"click\",function(){save(\"all\");});\n  root.querySelector('[data-choice=\"settings\"]').addEventListener(\"click\",function(){\n    root.querySelector(\".cdhl-cookie-copy\").innerHTML = 'Manage your consent preferences. Necessary technologies are always active. You can choose whether to allow functional, analytics and marketing technologies.<div class=\"cdhl-cookie-settings\"><label><input type=\"checkbox\" checked disabled>Necessary (always active)</label><label><input type=\"checkbox\" id=\"cdhl-cookie-functional\">Functional</label><label><input type=\"checkbox\" id=\"cdhl-cookie-analytics\">Analytics</label><label><input type=\"checkbox\" id=\"cdhl-cookie-marketing\">Marketing</label></div>';\n    var actions=root.querySelector(\".cdhl-cookie-actions\");\n    actions.innerHTML='<button type=\"button\" data-choice=\"necessary\">Strictly Necessary Only</button><button type=\"button\" data-choice=\"save\">Save Preferences</button>';\n    actions.querySelector('[data-choice=\"necessary\"]').addEventListener(\"click\",function(){save(\"necessary\");});\n    actions.querySelector('[data-choice=\"save\"]').addEventListener(\"click\",function(){save(JSON.stringify({functional:document.getElementById(\"cdhl-cookie-functional\").checked,analytics:document.getElementById(\"cdhl-cookie-analytics\").checked,marketing:document.getElementById(\"cdhl-cookie-marketing\").checked}));});\n  });\n})();\n</script>";
// AEM contact forms: each form page carries its own hidden :redirect target; a POST to the page URL answers with a redirect there (DHL servlet behaviour).
const FORM_REDIRECTS={"/fr-en/microsites/supply-chain/fulfillment-network/get-a-quote.html": "/fr-en/microsites/supply-chain/fulfillment-network/get-a-quote/thank-you.html","/fr-en/home/specialized-industry-capabilities/reverse-logistics-solutions-for-businesses/contact-our-supply-chain-experts.html": "/fr-en/home/specialized-industry-capabilities/reverse-logistics-solutions-for-businesses/contact-our-supply-chain-experts/thank-you.html","/fr-en/home/redirect/sme-hub/get-a-fulfillment-quote.html": "/fr-en/microsites/supply-chain/fulfillment-network/get-a-quote/thank-you.html","/fr-en/home/redirect/csi/reverse-logistics/connect-with-a-supply-chain-expert.html": "/fr-en/home/specialized-industry-capabilities/reverse-logistics-solutions-for-businesses/contact-our-supply-chain-experts/thank-you.html","/fr-en/home/redirect/csi/reverse-logistics/connect-with-a-dfn-expert.html": "/fr-en/microsites/supply-chain/fulfillment-network/get-a-quote/thank-you.html","/fr-en/home/freight/contact-freight-shipping-experts.html": "/fr-en/home/freight/contact-freight-shipping-experts/thank-you.html","/fr-en/home/freight/tools/european-road-freight-quote-tool.html": "/fr-en/home/freight/tools/request-european-road-freight-quote/thank-you.html","/fr-en/home/freight/tools/request-european-road-freight-quote.html": "/fr-en/home/freight/tools/request-european-road-freight-quote/thank-you.html","/fr-en/home/footer/accessibility.html": "/fr-en/home/footer/accessibility/thank-you.html","/fr-en/home/supply-chain/contact-our-experts.html": "/fr-en/home/supply-chain/contact-our-experts/thank-you.html","/fr-en/home/global-forwarding/open-an-account.html": "/fr-en/home/global-forwarding/open-an-account/thank-you.html","/fr-en/home/global-forwarding/contact-our-freight-shipping-experts.html": "/fr-en/home/global-forwarding/contact-our-freight-shipping-experts/thank-you.html"};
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
  // AEM contact forms: POST to a form page URL -> redirect to the page's configured :redirect thank-you page; GET/HEAD falls through to the static page.
  if(FORM_REDIRECTS[p]){
    if(req.method==='POST')return Response.redirect(new URL(FORM_REDIRECTS[p],req.url).toString(),302);
    const page=await env.ASSETS.fetch(new Request(new URL(p,req.url),{method:req.method}));
    if(page.ok)return page;
  }
  // open-an-account's thank-you URL renders the Open an Account page itself on DHL.
  if(p==='/fr-en/home/global-forwarding/open-an-account/thank-you.html'&&(req.method==='GET'||req.method==='HEAD')){
    const page=await env.ASSETS.fetch(new Request(new URL('/fr-en/home/global-forwarding/open-an-account.html',req.url),{method:'GET'}));
    if(page.ok)return new Response(await page.text(),{headers:{'content-type':'text/html; charset=utf-8'}});
  }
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
  if(p==='/fragments/guest/api/v2/logger/gaq'){
    if(req.method==='POST')return new Response('true',{headers:{'content-type':'application/json','cache-control':'no-store'}});
    return json({path:'',status:'Bad Request Error'},400);
  }
  if(p==='/fragments/cj-v2/fs/api/regularshipment/v2/notify-issue'){
    if(req.method==='POST')return new Response('true',{headers:{'content-type':'application/json','cache-control':'no-store'}});
    return json({path:'',status:'Bad Request Error'},400);
  }
  if(p==='/utapi'){
    const id=(u.searchParams.get('trackingNumber')||'').trim().toUpperCase();
    if(!/^[A-Z0-9]{4,25}$/.test(id))return json({shipments:[]});
    if(!globalThis.__trackFx){
      try{const fr=await env.ASSETS.fetch(new Request(new URL('/assets/api/tracking-fixtures.json',req.url)));globalThis.__trackFx=fr.ok?await fr.json():{};}catch{globalThis.__trackFx={};}
    }
    const fx=globalThis.__trackFx[id];
    if(fx)return json(fx);
    // Simulated (not captured) record: GH-prefixed numbers return a deterministic CN -> GH Express shipment that advances with real time.
    if(/^GH\d{7}$/.test(id))return json({shipments:[shipment(id)]});
    return json({title:'No result found',status:404,detail:'No shipment with given tracking number found.'},404);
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
    // Captured result pages per query (all pages + section facet pages): /assets/api/search-pages/<slug>.json keyed "<section>|<start>".
    try{
      const q=JSON.parse(body),query=String(q.query||'').trim().toLowerCase(),slug=query.replace(/[^a-z0-9]+/g,'-');
      let section='';
      try{for(const d of q.dataSourceRestrictions||[])for(const f of d.filterOptions||[]){const v=f.filter&&f.filter.valueFilter;if(v&&v.operatorName==='section'&&v.value)section=String(v.value.stringValue||'');}}catch{}
      const start=String(q.start??'0');
      globalThis.__searchPageFiles=globalThis.__searchPageFiles||{};
      if(slug&&!globalThis.__searchPageFiles[slug]){
        const fr=await env.ASSETS.fetch(new Request(new URL('/assets/api/search-pages/'+slug+'.json',req.url)));
        globalThis.__searchPageFiles[slug]=fr.ok?await fr.json():null;
      }
      const file=globalThis.__searchPageFiles[slug];
      const page=file&&file[section+'|'+start];
      if(page)return new Response(page,{headers:{'content-type':'application/json','cache-control':'no-store'}});
      if(file)return json({results:[],resultCountEstimate:'0',resultCounts:{sourceResultCounts:[]}});
    }catch{}
    return json({results:[],resultCountEstimate:'0',resultCounts:{sourceResultCounts:[]}});
  }
  if(p==='/global/dhl/news-alerts.gnf.json'){
    u.pathname='/assets/global/dhl/news-alerts.gnf.json';
    return env.ASSETS.fetch(new Request(u,req));
  }
  // Tracking content injection: DHL serves captured AEM fragments per (service, statusCode); the tracking app injects them in place of the default FAQ block.
  const inj=p.match(/^\/fr-en\/home\/tracking\/tracking-content-injection\/([a-z0-9-]+)\/([a-z0-9-]+)\.html$/i);
  if(inj){
    const target=new URL('/assets/fragments/utapi-content-injection/'+inj[1].toLowerCase()+'/'+inj[2].toLowerCase()+'.html',req.url);
    const r=await env.ASSETS.fetch(new Request(target,req));
    if(r.ok)return new Response(await r.text(),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
    return new Response('',{status:404});
  }
  // CSR analytics beacon fired by injected tracking content: DHL answers 200 with this tiny HTML document.
  if(p==='/api/csr/prod/csr-analytics')return new Response('<!DOCTYPE html>\r\n<html>\r\n<head>\r\n  <title>CSR Analytics</title>\r\n</head>\r\n<body>\r\n</body>\r\n</html>',{headers:{'content-type':'text/plain','cache-control':'no-store'}});
  // CSR engine lookup tables requested for multi-shipment results: captured JSON data files.
  if(p.startsWith('/api/csr/prod/data/')&&/^[a-z0-9._-]+$/i.test(p.slice('/api/csr/prod/data/'.length))){
    const r=await env.ASSETS.fetch(new Request(new URL('/assets'+p,req.url),req));
    if(r.ok)return new Response(await r.text(),{headers:{'content-type':'application/json','cache-control':'no-store'}});
    return new Response('',{status:404});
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
    const EU=new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE']);
    const internationalKey='EXP_INTERNATIONAL_ENDOFDAY_'+(EU.has(destinationCountry)&&EU.has(originCountry)?'EU':(get('option.DOCUMENTS','false')==='true'?'DOC':'NONDOC'));
    const easyKey='EXP_EASY_DOC';
    const domesticKey='EXP_DOMESTIC_ENDOFDAY';
    const base=domestic?22.24+weight*1.5:49.47+weight*2.125;
    const easy=domestic?26+weight*2.5:54+weight*2.5;
    const call=easy+(domestic?12.24:12.72);
    const uuid=(method,key)=>{const h=hash([marketCountry,originCountry,destinationCountry,shippingDate,weight,method,key].join('|'));return h+'-'+h.slice(0,4)+'-4'+h.slice(1,4)+'-8'+h.slice(2,5)+'-'+h+h.slice(0,4)};
    const makeOffer=(key,method,amount,paymentOptions,addOns,extra={})=>{
      const id=uuid(method,key);
      return {
        type:'SIMPLE',id,key,addOns,acceptedPaymentMethods:paymentOptions.includes('ONLINE')?allPayments:[],
        acceptedPaymentOptions:paymentOptions,businessUnit:'EXP',
        cutOffDateTime:shippingDate+'T16:00',estimatedDeliveryTime:deliveryDate+'T23:59',
        estimatedDeliveryTimeDisplayType:'LATEST_END_OF_DAY',information:[],literalPaymentMethods:paymentOptions.includes('ONLINE')?PAYMENT_ICONS:[],
        pathToPurchaseLink:'/fragments/cj-v2/gaq/api/purchase/'+(method==='CALL'?'express':'express3')+'?'+(()=>{const q=new URLSearchParams();const p=(k,v)=>q.set(k,String(v));const prod=key===easyKey?['7','EXPRESS EASY']:['U','EXPRESS WORLDWIDE'];p('items(0).weight',weight);p('items(0).height',dimensions.height);p('items(0).length',dimensions.length);p('items(0).width',dimensions.width);p('items(0).quantity',quantity);p('items(0).unitSystem',unitSystem);p('marketCountry',marketCountry);p('originZip',get('originZip',''));p('originCity',get('originCity',''));p('originCountry',originCountry);p('destinationZip',get('destinationZip',''));p('destinationCity',get('destinationCity',''));p('destinationCountry',destinationCountry);p('language',language);p('selectedSegment',String(selectedSegment).toLowerCase());p('option.SHIPPING_DATE',shippingDate);p('receiverAddressType',get('receiverAddressType','RESIDENTIAL'));p('option.OFFER_ID',id);p('option.PRODUCT_CODE',prod[0]);p('option.PRODUCT',prod[0]);p('option.EXP_PRODUCT_NAME',prod[1]);p('option.PURCHASE_METHOD',method);p('option.payment',paymentOptions[0]||'ONLINE');p('option.EXP_PRICE_CURRENCY',currency);p('option.EXP_PRICE_AMOUNT',Number(amount.toFixed(2)));return q.toString();})(),
        ...(method==='CALL'?{}:{pathToPurchaseLinkType:'REDBOX_EXPRESS'}),
        price:{currencyCode:currency,tax:'WITH',amount:Number(amount.toFixed(2)),billingAmount:Number(amount.toFixed(2)),billingCurrencyCode:currency},
        properties,purchaseMethod:method,rank:0,...extra
      };
    };
    const offers=[
      makeOffer(domestic?domesticKey:internationalKey,'WALK',base,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}],{locatorLink:LOCATOR_WALK}),
      makeOffer(easyKey,'WALK',easy,['SERVICEPOINT'],[{key:'INSURANCE'}],{locatorLink:LOCATOR_SERVICEPOINT}),
      makeOffer(easyKey,'CLICK',easy,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}]),
      makeOffer(domestic?domesticKey:internationalKey,'CALL',call,['ONLINE'],[{key:'INSURANCE'},{key:'GO_GREEN_PLUS'}],{supportContactInformation:{emails:[],phoneNumbers:[{phoneNumber:get('supportPhone','Contact CDHL customer service')} ]}})
    ];
    return json({initialSet,metadata:{buildProperties:[],earliestShippingDate:new Date().toISOString().slice(0,10),processingStart:timestamp,processingEnd:new Date(Date.now()+1).toISOString()},options:[{key:'DOCUMENTS',value:get('option.DOCUMENTS','false')},{key:'SHIPPING_DATE',type:'date',value:shippingDate}],staticOffers:[],offers});
  }
  if((p==='/fragments/cj-v2/gaq/api/purchase/express3'||p==='/fragments/cj-v2/gaq/api/purchase/express') && (req.method==='GET'||req.method==='POST')){
    // RedBox booking handoff payload, same shape as www.dhl.com /fragments/cj-v2/gaq/api/purchase/express3
    const get=(k,fb='')=>u.searchParams.get(k)??fb;
    const num=(k,fb)=>{const n=Number(get(k,String(fb)));return Number.isFinite(n)?n:fb;};
    const method=get('option.PURCHASE_METHOD','WALK');
    const payOpt=get('option.payment','ONLINE');
    const productCode=get('option.PRODUCT_CODE',get('option.PRODUCT','U'));
    const productName=get('option.EXP_PRODUCT_NAME',productCode==='7'?'EXPRESS EASY':'EXPRESS WORLDWIDE');
    const payload={
      fromCustomer:{address:{countryCode:get('originCountry','FR'),cityName:get('originCity',''),postCode:get('originZip','')}},
      toCustomer:{address:{countryCode:get('destinationCountry','FR'),cityName:get('destinationCity',''),postCode:get('destinationZip',''),addressType:String(get('receiverAddressType','RESIDENTIAL')).toUpperCase()==='BUSINESS'?'BUSINESS':'PRIVATE'}},
      pieces:[{quantity:num('items(0).quantity',1),weight:num('items(0).weight',1),width:num('items(0).width',15),length:num('items(0).length',20),height:num('items(0).height',10),weightUnit:'KG',sizeUnit:'CM',packageType:'CUSTOM',packageId:'OWN1'}],
      paymentInfo:{transportation:{paymentMethod:payOpt==='SERVICEPOINT'?'CASH':'ONLINE_PAYMENT'}},
      product:{globalProductCode:productCode,localProductCode:productCode,globalProductName:productName,payment:{total:{currency:get('option.EXP_PRICE_CURRENCY','EUR'),value:Number(get('option.EXP_PRICE_AMOUNT','0'))||0}}},
      type:'DOCUMENT',
      shippingDate:get('option.SHIPPING_DATE',new Date().toISOString().slice(0,10)),
      fromContactKey:'00',toContactKey:'00',
      gaqQuoteID:get('option.OFFER_ID',get('quoteId','')),
      segmentType:String(get('selectedSegment','PRIVATE')).toUpperCase(),
      languageCode:get('language','en'),
      shpType:method
    };
    return json(payload);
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
  if(p==='/fragments/guest/api/v2/rules'){
    const cc=(u.searchParams.get('countryCode')||'FR').toUpperCase();
    const target=new URL('/assets/fragments/guest/api/v2/rules-'+(['FR','DE'].includes(cc)?cc:'FR')+'.json',req.url);
    return env.ASSETS.fetch(new Request(target,req));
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
