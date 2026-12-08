import {loadLanguage,setLanguage,addLanguageToggle,translateTextNodes,observeTranslations,type Language} from './i18n';
import './style.css';
let currentLanguage:Language='en';
void loadLanguage().then(lang=>{currentLanguage=lang;translateTextNodes(document.body,lang);observeTranslations(document.body);const host=document.querySelector<HTMLElement>('.brand')||document.querySelector<HTMLElement>('header nav')!;addLanguageToggle(host,async next=>{currentLanguage=next;await setLanguage(next);translateTextNodes(document.body,next);},lang);chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.language){currentLanguage=changes.language.newValue==='zh-CN'?'zh-CN':'en';translateTextNodes(document.body,currentLanguage);}});});import {saveLicense,clearLicense,hasValidLicense} from './license';
const status=document.querySelector('#status')!;
document.querySelector('#back')!.addEventListener('click',()=>chrome.tabs.create({url:chrome.runtime.getURL('editor.html')}));
document.querySelector('#activate')!.addEventListener('click',async()=>{const code=(document.querySelector('#license-key') as HTMLInputElement).value;if(!code.trim()){status.textContent='Enter a license key first.';return;}status.textContent='Checking license…';try{await saveLicense(code);status.textContent='License activated on this device.';}catch(e){status.textContent=e instanceof Error?e.message:'Could not verify license.';}});
document.querySelector('#deactivate')!.addEventListener('click',async()=>{if(!await hasValidLicense()){await clearLicense();status.textContent='No active license.';return;}await clearLicense();status.textContent='License deactivated.';});
void hasValidLicense().then(active=>{if(active)status.textContent='Pro license verified locally.';});
