(function(){
    window.addEventListener('dhl_utf_consent', function(ev){
        if(window.phApp && window.phApp.OptanonWrapper){
            var de = ev.detail && ev.detail.ConsentGroups;
            var groups = fetchGroups(de);
            window.phApp.OptanonWrapper(groups);
        }
    });
    
    if(window.dhl_utf_consent && window.dhl_utf_consent.ConsentGroups){
        var groups = fetchGroups(window.dhl_utf_consent.ConsentGroups);
        window.phApp.OptanonWrapper(groups);
    }

    function fetchGroups(de){
        var groups = [];
        for(var i in de){
            if(de[i]){
                groups.push(i);
            }
        }
        return groups;
    }
}())