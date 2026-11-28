import {WATER_COLORS,WATER_RANGES,WATER_DEFAULTS,WATER_PRESETS,loadWaterSettings,saveWaterSettings,normalizeWaterSettings} from './inspection-water-settings.js';
import './inspection-water-panel.css';

/** A small DOM editor; only the water shader receives these changes. */
export function createInspectionWaterPanel({root,water,reducedMotion=false}){
  let storage;try{storage=window.localStorage;}catch{}
  water.setSettings(loadWaterSettings(storage));
  const trigger=root.querySelector('[data-inspect-action="background"]');
  const panel=document.createElement('aside');
  panel.className='inspection-water-panel';panel.id='inspection-water-panel';panel.hidden=true;
  panel.setAttribute('aria-labelledby','inspection-water-title');
  panel.innerHTML=`<header><div><span>WATER & COLOR</span><h2 id="inspection-water-title">背景调节</h2></div><button type="button" data-water-close aria-label="收起背景调节面板">×</button></header>
    <div class="inspection-water-scroll">
      <p class="water-intro">拖动即可预览 · 设置自动保存在此浏览器</p>
      <div class="water-presets" role="group" aria-label="背景配色预设">${WATER_PRESETS.map((preset,index)=>`<button type="button" data-water-preset="${index}" aria-pressed="false">${preset.name}</button>`).join('')}</div>
      ${['色彩','水流','细节'].map(group=>`<fieldset><legend>${group}</legend>${group==='色彩'?`<div class="water-colors">${WATER_COLORS.map(([key,label])=>`<label><span>${label}</span><input type="color" data-water-key="${key}" aria-label="${label}"><output data-water-value="${key}"></output></label>`).join('')}</div>`:''}${WATER_RANGES.filter(range=>range[6]===group).map(([key,label,min,max,step])=>`<label class="water-slider"><span>${label}<output data-water-value="${key}"></output></span><input type="range" min="${min}" max="${max}" step="${step}" data-water-key="${key}" aria-label="${label}"></label>`).join('')}</fieldset>`).join('')}
      ${reducedMotion?'<p class="water-intro">系统已启用减少动态效果，水流和颜色动画保持静止。</p>':''}
    </div>
    <footer><button type="button" data-water-pause aria-pressed="false">暂停动画</button><button type="button" data-water-reset>恢复默认</button><span role="status" aria-live="polite" class="water-save-status"></span></footer>`;
  root.append(panel);
  const events=new AbortController(),options={signal:events.signal};
  let opened=false;
  const format=(key,value)=>key==='direction'?`${Math.round(value)}°`:key==='vignette'||key==='cycleAmount'?`${Math.round(value*100)}%`:`${value.toFixed(2)}×`;
  function sync(){
    const settings=water.settings;
    panel.querySelectorAll('[data-water-key]').forEach(input=>{
      const key=input.dataset.waterKey,value=settings[key];input.value=value;
      panel.querySelector(`[data-water-value="${key}"]`).textContent=input.type==='color'?value:format(key,value);
    });
    panel.querySelector('[data-water-pause]').textContent=settings.paused?'继续动画':'暂停动画';
    panel.querySelector('[data-water-pause]').setAttribute('aria-pressed',String(settings.paused));
    panel.querySelector('[data-water-pause]').disabled=reducedMotion;
    panel.querySelectorAll('[data-water-preset]').forEach(button=>{
      const preset=normalizeWaterSettings(WATER_PRESETS[Number(button.dataset.waterPreset)].values);
      button.setAttribute('aria-pressed',String(Object.keys(WATER_DEFAULTS).filter(key=>key!=='paused').every(key=>preset[key]===settings[key])));
    });
  }
  function save(){panel.querySelector('.water-save-status').textContent=saveWaterSettings(storage,water.settings)?'已自动保存':'当前可用，浏览器未允许保存';}
  function setOpen(value,{focus=true}={}){
    opened=value;panel.hidden=!value;trigger.setAttribute('aria-expanded',String(value));
    if(focus)(value?panel.querySelector('[data-water-close]'):trigger).focus({preventScroll:true});
  }
  panel.addEventListener('input',event=>{
    const input=event.target.closest('[data-water-key]');if(!input)return;
    water.setSettings({[input.dataset.waterKey]:input.type==='color'?input.value:input.valueAsNumber});sync();
    panel.querySelector('.water-save-status').textContent='实时预览中';
  },options);
  panel.addEventListener('change',save,options);
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.hasAttribute('data-water-close')){setOpen(false);save();return;}
    if(button.hasAttribute('data-water-preset'))water.setSettings(normalizeWaterSettings(WATER_PRESETS[Number(button.dataset.waterPreset)].values));
    else if(button.hasAttribute('data-water-reset'))water.setSettings(WATER_DEFAULTS);
    else if(button.hasAttribute('data-water-pause'))water.setSettings({paused:!water.settings.paused});
    else return;
    sync();save();
  },options);
  sync();
  return {get opened(){return opened;},toggle(){setOpen(!opened);},close({focus=false}={}){if(opened){save();setOpen(false,{focus});}},dispose(){events.abort();panel.remove();}};
}
