# Khorcha-Bhag

This app is a personal finance management app. Will be developed as a react based PWA. There will be 2 main features. 

## Khorcha (The spend tracker)

First one is a spend tracker. This 2 main thing, create categories of expenses. And start tracking expenses as we spend. The data to be stored in browser storage (whichever seems fit) user do not need to log in as they can work on full offline mode. The users would have the option to export the data as csv/json files. There will be dashboards with charts of expenses in different perspective. 

### Future scope
The users will also have the option to go online with it. This would require users to log in using firebase auth. Then the whole data would be moved to a firebase storage for the user. 

## Khorcha-Bhag (Splitwise clone)
This would require a group of logged in user. Where a user can create a 'Bhag' and invite others via email. Users need to sign up and join the bhag. Now they can record payments among themselves and expenses incured by them (like in a trip). They can include or exclude users from a expense, they can split equally (default) or using percentage and share options. 

Initially there will be a offline mode where only the user who installed the PWA would use it and in this case everything will be stored in browser storage. For the online mode with actual co-users and live sharing would need authenticated usrs. 

There will be a export report section as well where users can export the expenses as json and csv. 



## Goal
Perform a deep analysis of the requirements. Do through analysis and take necesesarry decisions to make the most sense of the app. Develop the app with the initial use case to serve as a offline only PWA, with the architectural provisions to build the online mode. We need unit tested, clean and cool design, proper decesion records and integration tests that run on CI/CD pipeline. Desing some github actions workflows as well to build this and create package. I'll take decesions later on how I want to deploy it. Use "Samanway Ghatak" and "samanwayghatak@gmail.com" as the credentials for git commits. Keep everything as a local commit and do not push anything anywhere right away. Do not ask any questions and run the whole thing by yourself. Keep in mind modern and catchy UX with a cool landing page with required CTAs are important. If required, generate images that would help the purpose. Whenever you need to take a decision, please do it yourself and keep a record of the decisions taken (analysis, design, architectural and implementation) in MD files in a folder and record the options and rationales behind the decisions. 

The name of the app is a easter egg on bengali language. If you add some more bengali references add some bengali inspired fonts/vector images in the app that would be a good touch.