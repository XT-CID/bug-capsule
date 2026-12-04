import {describe,it,expect,vi} from 'vitest';
import {detectLanguage,messages,setLanguage} from '../src/i18n';
describe('i18n',()=>{
 it('prefers a supported saved preference, then browser UI language, then navigator language',()=>{
  expect(detectLanguage('en','zh-CN','zh-TW')).toBe('en');expect(detectLanguage(undefined,'zh-HK','en-US')).toBe('zh-CN');expect(detectLanguage(undefined,undefined,'fr-FR')).toBe('en');
 });
 it('has matching non-empty dictionary keys',()=>{
  expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages['zh-CN']).sort());
  for(const key of Object.keys(messages.en)){expect(messages.en[key as keyof typeof messages.en]).not.toBe('');expect(messages['zh-CN'][key as keyof typeof messages['zh-CN']]).not.toBe('');}
 });
 it('persists a manually selected language',async()=>{const set=vi.fn().mockResolvedValue(undefined);vi.stubGlobal('chrome',{storage:{local:{set}}});await setLanguage('zh-CN');expect(set).toHaveBeenCalledWith({language:'zh-CN'});vi.unstubAllGlobals();});
});

describe('shipping locale and site configuration',()=>{
 it('keeps official support, sponsor, and attribution values configured',async()=>{const {AFDIAN_URL,SUPPORT_EMAIL,OPERATOR_NAME}=await import('../src/config');expect(AFDIAN_URL).toBe('https://ifdian.net/a/XT856');expect(SUPPORT_EMAIL).toBe('378440607@qq.com');expect(OPERATOR_NAME).toBe('XT');});
 it('has locale-aware report headings and labels',async()=>{
  const {markdown}=await import('../src/core');
  const capsule:any={report:{title:'按钮异常',severity:'High',steps:'点击',expected:'正常',actual:'失败'},metadata:{url:'https://host.test',title:'页面',viewport:'10x10',dpr:1,browser:'Edge',os:'macOS',language:'zh-CN',timezone:'Asia/Shanghai',timestamp:'now'},include:{url:true},image:''};
  const output=markdown(capsule,'zh-CN');expect(output).toContain('复现步骤');expect(output).toContain('严重程度');expect(output).toContain('页面网址');
 });
});
