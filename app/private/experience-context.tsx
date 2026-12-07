"use client";
import {createContext,useContext} from 'react';
import type {ProfileConfig} from '../onboarding';

export const ExperienceContext=createContext<ProfileConfig|null>(null);
export const useExperience=()=>useContext(ExperienceContext);
