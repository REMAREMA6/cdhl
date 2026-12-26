//window.onload = initPage();
// function initPage() {
//     // handleRoleForHeadings();
//     handleListForCards ();
// }
//start



function dropDown() {
  var DropDownBtn = document.getElementsByClassName("nav-list-items")[0];
  var dropDownListParent = document.getElementsByClassName("nav-list-items")[0];
  var subMenuNav = document.getElementsByClassName("sub-menu")[0];
  if (DropDownBtn && subMenuNav.classList.contains("show") == true) {
    dropDownListParent.classList.remove("active");
    DropDownBtn.setAttribute("aria-expanded", "false");
    subMenuNav.classList.remove("show");
    subMenuNav.setAttribute("aria-hidden", "true");
    dropDownListParent.children[0]
      .getElementsByTagName("i")[0]
      .classList.add("icon-arrow-down-5");
    dropDownListParent.children[0]
      .getElementsByTagName("i")[0]
      .classList.remove("icon-arrow-up-5");
  } else {
    dropDownListParent.classList.add("active");
    DropDownBtn.setAttribute("aria-expanded", "true");
    subMenuNav.classList.add("show");
    subMenuNav.setAttribute("aria-hidden", "false");
    dropDownListParent.children[0]
      .getElementsByTagName("i")[0]
      .classList.add("icon-arrow-up-5");
    dropDownListParent.children[0]
      .getElementsByTagName("i")[0]
      .classList.remove("icon-arrow-down-5");
  }
}

//SUP-93811
let ToggleElement = document.getElementById('shortHeaderToggleMenu'); 
if(ToggleElement){
  ToggleElement.addEventListener('click', function() {
        toggle_menu();
});
}

let ToggleElement2 = document.getElementById('shortHeaderToggleMenu2'); 
if(ToggleElement2){
  ToggleElement2.addEventListener('click', function() {
        toggle_menu();
});
}
//End of SUP-93811

//main Header for mobile
function toggle_menu() {
  var personaNav_Bar = document.getElementsByClassName("nav-main-bar")[0];
  var mobilePrimaryNav = document.getElementsByClassName("header-menu")[0];
  var mobileMenuIcon = document.getElementsByClassName("mobile-menu")[0];
  // var cancelMobileIcon = document.getElementsByClassName('cross-icon-mobile')[0];
  var getBody = document.body;
  // var mobileFocus = document.getElementsByClassName('mobile-menu-move')[0].querySelector('ul.list-items').querySelectorAll('li')[0];
  var macDropdownOpen = document.querySelector(".nav-list-items.active button");
  if (
    window.innerWidth < 1024 &&
    mobilePrimaryNav.classList.contains("show") == false
  ) {
    personaNav_Bar.classList.add("show");
    mobilePrimaryNav.classList.add("show");
    // cancelMobileIcon.style.display='block';
    getBody.classList.add("move-left");
    getBody.classList.add("menu-scroll-hide");
    mobilePrimaryNav.classList.remove("hide");
    mobilePrimaryNav.classList.add("mobile-menu-move");
    mobileMenuIcon.firstElementChild.classList.remove("icon-menu");
    mobileMenuIcon.firstElementChild.classList.add("icon-cancel");
    // mobileMenuIcon.setAttribute("title", "close toggle menu");
    mobileMenuIcon.setAttribute("aria-expanded", "true");
    document
      .querySelector(".mobile-menu-move")
      .querySelectorAll("a")[0]
      .focus();
    macDropdownOpen && macDropdownOpen.setAttribute("aria-expanded", "true");
  } else {
    mobilePrimaryNav.classList.remove("show");
    getBody.classList.remove("move-left");
    getBody.classList.remove("menu-scroll-hide");
    personaNav_Bar.classList.remove("show");
    // cancelMobileIcon.style.display='none';
    mobilePrimaryNav.classList.add("hide");
    mobilePrimaryNav.classList.remove("mobile-menu-move");
    mobileMenuIcon.firstElementChild.classList.remove("icon-cancel");
    mobileMenuIcon.firstElementChild.classList.add("icon-menu");
    // mobileMenuIcon.setAttribute('title', 'toggle menu');
    mobileMenuIcon.setAttribute("aria-expanded", "false");
    var mobileLogo = document.querySelector(".mobile-menu-block button");
    mobileLogo && mobileLogo.focus();
    macDropdownOpen && macDropdownOpen.setAttribute("aria-expanded", "false");
  }
}
// external home page close menu
function closeMenu() {
  var mobileMenuIcon = document.getElementsByClassName("mobile-menu")[0];
  mobileMenuIcon.focus();
}
// persona header for desktop
function secondDropDown(event) {
  // debugger;
  var getArrowIcon = document.querySelector(".nav-list-items .icon");
  var areaOfExpert = document.querySelectorAll(".area-experts");
  var subItemsMenu = document.querySelectorAll(".sub-items");
  var areaOfExperts;
  if (event && event.type == "blur") {
    areaOfExperts = document.querySelector(".nav-list-items.active button");
  } else {
    areaOfExperts = event.currentTarget;
  }
  if (!areaOfExperts) {
  }
  var listItem = areaOfExperts && areaOfExperts.parentElement;
  var subItems = listItem && listItem.getElementsByClassName("sub-items")[0];
  // var subItemsParent = subItems.parentElement;

  if (areaOfExpert.length >= 0) {
    for (var i = 0; i < areaOfExpert.length; i++) {
      var element = areaOfExpert[i];
      var buttonDatPhValue = element.getAttribute("data-ph-id");
      var buttonAreaDataPhValue =
        areaOfExperts && areaOfExperts.getAttribute("data-ph-id");
      if (buttonAreaDataPhValue != buttonDatPhValue) {
        element.setAttribute("aria-expanded", "false");
        var arrowIcon =
          element.parentElement && element.parentElement.querySelector(".icon");
        arrowIcon.classList.remove("icon-arrow-up-5");
        arrowIcon.classList.add("icon-arrow-down-5");
      }
    }
  }
  if (subItemsMenu.length >= 0) {
    for (var i = 0; i < subItemsMenu.length; i++) {
      var element = subItemsMenu[i];
      var subMenuDataPhValue = element.getAttribute("data-ph-id");
      var subMenuItemsDataValue = subItems.getAttribute("data-ph-id");
      if (subMenuDataPhValue != subMenuItemsDataValue) {
        element.classList.remove("show");
        element.setAttribute("aria-hidden", "true");
        element.parentElement.classList.remove("active");
        var arrowIcon =
          element.parentElement && element.parentElement.querySelector(".icon");
        arrowIcon && arrowIcon.classList.remove("icon-arrow-up-5");
        arrowIcon && arrowIcon.classList.add("icon-arrow-down-5");
      }
    }
  }

  element = subItems;

  if (subItems.classList.contains("show")) {
    subItems.classList.remove("show");
    listItem.classList.remove("active");
    subItems.setAttribute("aria-hidden", "true");
    areaOfExperts.setAttribute("aria-expanded", "false");
    var arrowIcon =
      element.parentElement && element.parentElement.querySelector(".icon");
    arrowIcon && arrowIcon.classList.remove("icon-arrow-up-5");
    arrowIcon && arrowIcon.classList.add("icon-arrow-down-5");
  } else {
    subItems.classList.add("show");
    listItem.classList.add("active");
    subItems.setAttribute("aria-hidden", "false");
    areaOfExperts.setAttribute("aria-expanded", "true");
    var arrowIcon =
      element.parentElement && element.parentElement.querySelector(".icon");
    arrowIcon && arrowIcon.classList.remove("icon-arrow-down-5");
    arrowIcon && arrowIcon.classList.add("icon-arrow-up-5");
  }
}
// areaOfExperts on blur close
function persona_focuse_close_menu(event) {
  setTimeout(function () {
    var activeEle = document.activeElement;
    var areaOfExperts = document.querySelector(".nav-list-items.active button");
    var listItem = areaOfExperts && areaOfExperts.parentElement;
    var subItems = listItem && listItem.getElementsByClassName("sub-items")[0];
    if (!subItems.contains(activeEle)) {
      secondDropDown(event);
    }
  }, 100);
}

// for mobile persona nav
function persona_toggle_menu() {
  var personaNav_Bar = document.getElementsByClassName("nav-main-bar")[1];
  var personaNav_headerBar = document.getElementsByClassName("header-menu")[1];
  var getBody = document.body;
  if (
    personaNav_headerBar &&
    personaNav_headerBar.classList.contains("show") == false
  ) {
    personaNav_headerBar.setAttribute("tabindex", "99");
    personaNav_headerBar.focus();
    personaNav_Bar.classList.add("show");
    personaNav_headerBar.classList.add("show");
    getBody.classList.add("menu-scroll-hide");
  } else {
    personaNav_headerBar.removeAttribute("tabindex", "99");
    personaNav_Bar.classList.remove("show");
    getBody.classList.remove("menu-scroll-hide");
    personaNav_headerBar.classList.remove("show");
  }
}
// mobile persona close
function persona_close_menu() {
  persona_toggle_menu();
}
// header position gdpr enable
function handleHeaderInGdpr() {
  var getBody = document.querySelector("body");
  var bodyPaddingTop = getBody.style.paddingTop.split("px")[0];
  var getHeaderHeight = document.querySelector(".ph-navigation");
  var headerHeaderHeightValue = getHeaderHeight.offsetHeight;
  var navTopValue = parseInt(bodyPaddingTop) + headerHeaderHeightValue + "px";
  var getNavigation = document.querySelectorAll(".nav-main-bar .header-menu");
  if (getNavigation.length) {
    if (getBody.classList.contains("cookie-popup-top")) {
      getNavigation[getNavigation.length - 1].style.top = navTopValue;
    } else {
      getNavigation[getNavigation.length - 1].style.top = "62px";
    }
  }
}
function resizeBody() {
  window.addEventListener("resize", function () {
    handleHeaderInGdpr();
  });
}
document.addEventListener("DOMContentLoaded", function () {
  var getPersona = phApp.siteType;
  var getTopNav = document.querySelector(".top-nav .list-items");
  var getSkiptContent = document.getElementById("skip-content");
  var getPhpageEle = document.querySelector(".ph-page");
  if (getTopNav) {
    var childListItem = getTopNav.children;
  }
  // setTimeout(() => {
  //     handleHeaderInGdpr();
  //     // var roleTabPanel = document.querySelectorAll('.slick-slide');
  //     // roleTabPanel.forEach((eachpanel)=>{
  //     //     eachpanel.setAttribute('role','listitem');
  //     // });
  //     var removelist = document.querySelectorAll('.ph-slider-container.ph-card-container.slick-slider');
  //     removelist.forEach((eachpanel) => {
  //         eachpanel.removeAttribute('role');
  //     });
  //     var roleTabPanel = document.querySelectorAll('.slick-slide');
  //     roleTabPanel.forEach((eachcard) => {
  //         eachcard.setAttribute('role', 'tabpanel');
  //     });

  // }, 6000)
  // resizeBody();

  var getUrlLocation = window.location.href;
  var getCurrentPage = getUrlLocation.split(phApp.baseUrl)[1];
  if (!getCurrentPage) {
    getCurrentPage =
      "/" + phApp.siteType + phApp.baseUrl.split(phApp.siteType)[1];
  }
  var getHeader = document.querySelector(".ph-header");
  var getPageAnchor = getHeader.querySelector(
    '[data-ph-href="' + getCurrentPage + '"]'
  );
  var getMobileHome = document.querySelector(
    ".list-items .mobile-persona-home"
  );
  // if(window.innerWidth)
  if (!getPageAnchor) {
    getPageAnchor = getHeader.querySelector(
      '[ph-href="' + getCurrentPage + '"]'
    );
  }

  if (getPageAnchor) {
    getPageAnchor.parentElement.classList.add("active");
    var getBtnMenu =
      getPageAnchor.parentElement.parentElement.previousElementSibling;
    if (getBtnMenu) {
      if (getBtnMenu.nodeName == "BUTTON") {
        getBtnMenu.classList.add("active");
      }
    }
  }
  document.addEventListener("click", function (e) {
    var getHeader = document.querySelector(".ph-header");
    var getAreasOfExperts = getHeader.querySelector(".drop-down");
    var personaNavBar = document.querySelector(
      ".ph-navigation .main-nav .nav-list-items.active"
    );
    var getSubmenu = getHeader.querySelector(".nav-list-items .sub-menu");
    var currentTartget = e.target;
    var getAttribute = currentTartget.getAttribute("data-ph-id");
    var isButtonEle;
    if (getAreasOfExperts) {
      isButtonEle =
        getAreasOfExperts.querySelector(
          '[data-ph-id="' + getAttribute + '"]'
        ) ||
        getAreasOfExperts.getAttribute("data-ph-id") == getAttribute ||
        (getSubmenu &&
          getSubmenu.querySelector('[data-ph-id="' + getAttribute + '"]'));
    }
    var subItemsMenu = document.querySelectorAll(".sub-items");

    if (
      subItemsMenu.length > 0 &&
      personaNavBar &&
      !personaNavBar.contains(e.target)
    ) {
      for (var i = 0; i < subItemsMenu.length; i++) {
        var element = subItemsMenu[i];
        element.classList.remove("show");
        element.setAttribute("aria-hidden", "true");
        element.parentElement &&
          element.parentElement.classList.remove("active");
        var arrowIcon =
          element.parentElement && element.parentElement.querySelector(".icon");
        arrowIcon && arrowIcon.classList.remove("icon-arrow-up-5");
        arrowIcon && arrowIcon.classList.add("icon-arrow-down-5");
      }
    }

    if (!isButtonEle && getSubmenu) {
      if (getSubmenu.classList.contains("show")) {
        var dropDownListParent =
          document.getElementsByClassName("nav-list-items")[0];
        getSubmenu.classList.remove("show");
        getSubmenu.parentElement.classList.remove("active");
        var arrowIcon =
          getSubmenu.parentElement &&
          getSubmenu.parentElement.querySelector(".icon");
        arrowIcon && arrowIcon.classList.remove("icon-arrow-up-5");
        arrowIcon && arrowIcon.classList.add("icon-arrow-down-5");
      } else {
      }
    }
    return true;
  });
  // skip to main
  if (getSkiptContent) {
    document
      .getElementById("skip-content")
      .addEventListener("focus", function () {
        document.querySelector(".skip-main").style.height = "40px";
      });
    document
      .getElementById("skip-content")
      .addEventListener("focusout", function () {
        document.querySelector(".skip-main").style.height = "auto";
      });
  }
  setTimeout(function () {
    var createNewEle = document.createElement("DIV");
    var nodeText_El = "<a id='acc-skip-content'>-</a>";
    var removeRole = document.querySelector(".ph-component-cntr.ph-widget-box");
    var removeRoleInJd = document.querySelector(".banner-block");
    createNewEle.innerHTML = nodeText_El;
    createNewEle.setAttribute("class", "skipTobody");
    getPhpageEle.appendChild(createNewEle);
    getPhpageEle.insertBefore(createNewEle, getPhpageEle.firstChild);
    if (getPhpageEle) {
      getPhpageEle.setAttribute("role", "main");
    }
    if (removeRole) {
      removeRole.removeAttribute("role");
    }
    if (removeRoleInJd) {
      removeRoleInJd.removeAttribute("role");
    }
    // To add styles for skipTobody div in internal
    if (phApp.siteType == "internal") {
      var getskipTobody = document.querySelector(".skipTobody");
      getskipTobody.setAttribute(
        "style",
        "width: 1px; height: 0.1px; overflow: hidden;"
      );
    }
  }, 500);
  // skip to main end
});

// Handling Multiple Main Regions
document.addEventListener("DOMContentLoaded", function () {
  var getPhpageEle = document.querySelector(".ph-page");

  setTimeout(function () {
    var removeRole = document.querySelector(".ph-component-cntr.ph-widget-box");
    var removeRoleInJd = document.querySelector(".banner-block");
    var removeRoleInTestimonialSlider = document.querySelector(
      ".ph-container-content-block.ph-static-slider"
    );
    var removeHeadingRoleInTestimonialSlider = document.querySelector(
      ".ph-component-cntr.ph-widget-box"
    );

    if (getPhpageEle) {
      getPhpageEle.setAttribute("role", "main");
      getPhpageEle.setAttribute("id", "acc-skip-content");
    }
    // if (removeRole) {
    //     removeRole.removeAttribute('role');
    // }
    if (removeRoleInJd) {
      removeRoleInJd.removeAttribute("role");
    }
  }, 500);
});

// heading levels
// function handleRoleForHeadings() {
//     var widgets = document.querySelectorAll('.ph-widget');
//     for (var i = 0; i < widgets.length; i++) {
//         var headingBlock = widgets[i].querySelector('.ph-widget-box');
//         if (headingBlock) {
//             var widgetHeadingLevel = headingBlock.querySelector('[ctr-content-key="title"], [component-content-key="h2-heading"]');
//             var headingHeroWidget = headingBlock.querySelector('[card-name^="ph-hero"]');
//             var headingList = headingBlock.querySelectorAll('[component-content-key="heading"], [card-content-key="heading"]');
//             for (var j = 0; j < headingList.length; j++) {
//                 headingList[j].removeAttribute('role');
//                 headingList[j].removeAttribute('aria-level');
//                 var headingRole = headingList[j].querySelector('[key-role], [card-content-key="heading"] > *:first-child, [component-content-key="heading"] > *:first-child');
//                 var headerExistList = headingList[j].querySelectorAll('h1,h2,h3,h4,h5,h6');
//                 if (headingRole && headingList[j] && !headingList[j].classList.contains('hide') && !headerExistList.length) {
//                     headingRole.setAttribute('role', 'heading');
//                     if (widgetHeadingLevel && !widgetHeadingLevel.classList.contains('hide') && !headingBlock.classList.contains('heading-block-hide')) {
//                         headingRole.setAttribute('aria-level', '3');
//                     }
//                     else if(headingHeroWidget) {
//                         headingRole.setAttribute('aria-level', '1');
//                     }
//                     else{
//                         headingRole.setAttribute('aria-level', '2');
//                     }
//                 }
//             }
//         }
//     }
// }

// Checking and list marking for cards
// function handleListForCards () {
//     var widgets = document.querySelectorAll('[as-element="ph-html-v1"]');
//     for (let i = 0; i < widgets.length; i++) {
//         var cardContainerBlock = widgets[i].querySelector('.ph-card-container');
//         if (cardContainerBlock) {
//             var cardBlock = cardContainerBlock.querySelectorAll('.ph-card');
//             if (cardBlock.length <= 1) {
//                 cardContainerBlock.removeAttribute('role');
//                 for (let j = 0; j < cardBlock.length; j++) {
//                     cardBlock[j].removeAttribute('role');
//                 }
//             } else {
//                 cardContainerBlock.setAttribute('role', 'list');
//                 for (let k = 0; k < cardBlock.length; k++) {
//                     cardBlock[k].setAttribute('role', 'listitem');
//                 }
//             }
//         }
//     }
// }

// UTM source tracking

function getCookie(cname) {
  var name = cname + "=";
  var decodedCookie = decodeURIComponent(document.cookie);
  var ca = decodedCookie.split(";");
  for (var i = 0; i < ca.length; i++) {
    var c = ca[i];
    while (c.charAt(0) == " ") {
      c = c.substring(1);
    }
    if (c.indexOf(name) == 0) {
      return c.substring(name.length, c.length);
    }
  }
  return null;
}

document.addEventListener("DOMContentLoaded", function () {
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 3000);
});
document.addEventListener("DOMContentLoaded", function () {
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 1000);
});
document.onload = function () {
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 1000);
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 3000);
};
window.onload = function () {
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 1000);
  setTimeout(function () {
    triggerloginApplyBtn();
  }, 3000);
};
if (document.readyState === "complete") {
  triggerloginApplyBtn();
} else {
  window.addEventListener("load", triggerloginApplyBtn);
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", triggerloginApplyBtn);
} else {
  triggerloginApplyBtn(); // Already loaded, call immediately
}

function triggerloginApplyBtn() {
  let elem = document.getElementById("loginApplyBtn");
  if (elem) {
    elem.addEventListener("click", function () {
      applyUrl();
    });
  }
}

let elem = document.getElementById("loginApplyBtn");
if (elem) {
  elem.addEventListener("click", function () {
    applyUrl();
  });
}

function getParameterByName(name, url) {
  if (!url) url = window.location.href;
  name = name.replace(/[\[\]]/g, "\\$&");
  var regex = new RegExp("[?&]" + name + "(=([^&#]*)|&|#|$)"),
    results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return "";
  return decodeURIComponent(results[2].replace(/\+/g, " "));
}

function applyUrl() {
  var Utm_Source = getCookie("utm_source");
  var Utm_Medium = getCookie("utm_medium");
  var Utm_Term = getCookie("utm_term");
  var Utm_Content = getCookie("utm_content");
  var Utm_Campaign = getCookie("utm_campaign");

  var externalApply = phApp.ddo.jobDetail.data.job.externalApply;
  var applyUrlElement = document.querySelectorAll(
    'a[ph-tevent="apply_click"]'
  )[0];
  var applyUrl, utmParamApplyURL, finalApplyURL;

  //get applyURL with href/data-applyurl attribute
  if (applyUrlElement && applyUrlElement.getAttribute("data-applyurl")) {
    applyUrl = applyUrlElement.getAttribute("data-applyurl");
    applyUrlElement.setAttribute("href", applyUrl);
    applyUrlElement.removeAttribute("data-applyurl");
  } else {
    applyUrl = applyUrlElement.getAttribute("href");
  }

  //if the UTM params exists - SUP-82299
  if (!Utm_Source == "") {
    //UTM params appending - code start - added SUP-57754
    function isHtmlString(string) {
      return string.endsWith(".html");
    }
    var applyUrlEndsWithHtml = isHtmlString(applyUrl);
    var kMap = {
      utm_source: Utm_Source,
      utm_medium: Utm_Medium,
      utm_term: Utm_Term,
      utm_content: Utm_Content,
      utm_campaign: Utm_Campaign,
    };
    var st = "";
    var tag;
    let result = [];
    for (i in kMap) {
      let required = i;
      if (required == "utm_source" && applyUrlEndsWithHtml) {
        st += "?" + i + "=" + kMap[i];
      } else if (kMap[i] != null) {
        st += "&" + i + "=" + kMap[i];
        result.push(kMap[i]);
      }
    }
    //proper encoded URL
    tag = result.join("%7C");
    //UTM params appending - code end - added SUP-57754

    // append UTM params to the apply URL without duplicate params
    utmParamApplyURL = (applyUrl + st)
      .replace(/([&?])([^&=]+)=([^&]*)(?=.*\b\2=[^&]*)/g, "")
      .trim();

    //for the avature jobs, tags param need to be appended to the URL
    if (applyUrl.includes("avature.net")) {
      applyUrl = (utmParamApplyURL + "&tags=" + tag)
        .replace(/([&?])([^&=]+)=([^&]*)(?=.*\b\2=[^&]*)/g, "")
        .trim();
    } else {
      applyUrl = utmParamApplyURL;
    }
  }
  //if no UTM params are available
  else {
  }

  applyUrlElement.setAttribute("href", applyUrl);

  //final redirect to the respective apply page
  // for external apply jobs
  if (externalApply) {
    applyUrlElement.setAttribute("target", "_blank");
  }
  // for internal apply jobs
  else {
    applyUrlElement.setAttribute("target", "_self");
  }
}
//SUP-127360
let customStyle = document.createElement("style");
customStyle.textContent = `
    .nav-mobile-block.phw-mobile-menu-active{
        z-index: 999 !important;
    }
`;
document.head.appendChild(customStyle);