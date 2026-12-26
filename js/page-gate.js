/* One clean page-open: nav + content stay hidden (spinner) until the first data (config, site text, notices) has arrived, then appear ONCE. Safety net: shows by itself after 3s. */
(function(){var H=document.documentElement,need={cfg:1,site:1,upd:1},open=0,tm;
H.classList.add("gate");
function reveal(){/* Initial content is already rendered by database initialization; only reveal it here. Avoid a second full render during page startup. */
 var b=document.body;b.classList.add("boot");H.classList.remove("gate");
 setTimeout(function(){b.classList.remove("boot")},900)}
function show(){if(open)return;open=1;clearTimeout(tm);
 var f=document.fonts&&document.fonts.ready,d=0,go=function(){if(d)return;d=1;reveal()};
 if(f&&f.then){f.then(go,go);setTimeout(go,700)}else go()}
window.gateOk=function(k){if(open)return;if(k)delete need[k];else need={};for(var x in need)return;show()};
tm=setTimeout(show,3000)})();
