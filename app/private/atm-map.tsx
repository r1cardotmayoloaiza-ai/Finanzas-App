"use client";
import {GoogleAtmMap} from './google-atm-map';

export function AtmMap(){
 return <GoogleAtmMap apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY||''}/>;
}
