"use client";
import {Onboarding} from './onboarding';
export function DemoProfile({onDone}:{onDone:()=>void}){return <Onboarding mode="demo" onDone={onDone}/>;}
