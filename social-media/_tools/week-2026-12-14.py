# Builds image specs + captions for Mon 14 - Sun 20 Dec 2026 ("December money week").
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_common_head.py")).read())
TAGS = "#RobayerWealthLab #FinancialLiteracy #Ghana"
posts = {
"2026-12-14": [
 ("1-morning-december-budget","Morning money tip","Make a <em>December budget</em> before you celebrate",
  L("List every December cost: gifts, travel, food, church, parties","Set a limit for each one","Keep January's rent and fees untouched"),
  "Free money resources and tools","robayerwealthlab.com/resources",
f"""MAKE A DECEMBER BUDGET BEFORE YOU CELEBRATE 🎄

December is the month money disappears fastest. 😅

Before the celebrations start:
1️⃣ List every December cost: gifts, travel, food, church, parties
2️⃣ Set a limit for each one
3️⃣ Keep January's rent, school fees and bills untouched

Enjoy December, but don't let it borrow from January.

Find free worksheets, guides and tools to plan your money:
👉 {U}/resources/

What's your biggest December expense? 👇🏾

#DecemberBudget {TAGS}"""),
 ("2-afternoon-fixed-deposits","Lunchtime lesson","Fixed deposits, <em>explained</em>",
  L("You place a sum of money with a bank for a fixed period","You agree an interest rate at the start","Withdrawing early may cost you some or all of the interest")+P("Check that the institution is licensed by the Bank of Ghana."),
  "Read our fixed deposits guide","robayerwealthlab.com/investment-centre/fixed-deposits",
f"""FIXED DEPOSITS, EXPLAINED 🏦

A fixed deposit is when you place a sum of money with a bank or financial institution for a fixed period, at an interest rate agreed at the start.

📌 Your money is locked for the term (for example, 3, 6 or 12 months)
📌 You earn the agreed interest at the end
📌 Withdrawing early may cost you some or all of that interest

✅ Before you invest, check that the institution is licensed by the Bank of Ghana, and compare rates and terms.

Learn how fixed deposits compare with T-bills and money market funds:
👉 {U}/investment-centre/fixed-deposits/

Have you ever used a fixed deposit? 👇🏾

#FixedDeposit #InvestingInGhana {TAGS}"""),
 ("3-evening-christmas-cost","Let's talk","How much will <em>Christmas</em> cost you this year?",
  O(("A","Less than GH₵500"),("B","GH₵500 to GH₵1,500"),("C","More than GH₵1,500"),("D","Don't ask me 😅")),
  "Plan it with our free Savings Goal Calculator","robayerwealthlab.com/calculators/savings-goal",
f"""BE HONEST 👀

How much do you think Christmas will cost you this year?

A. Less than GH₵500
B. GH₵500 to GH₵1,500
C. More than GH₵1,500
D. Don't ask me 😅

Reply below 👇🏾

Here's a tip for next year: divide your Christmas budget by 12 and save that amount every month starting in January. Our free Savings Goal Calculator does the maths for you.
👉 {U}/calculators/savings-goal/

#ChristmasSpending {TAGS}"""),
],
"2026-12-15": [
 ("1-morning-dont-borrow-for-christmas","Morning money tip","Don't <em>borrow</em> for Christmas",
  "A few days of celebration shouldn't cost you months of repayments."+L("Celebrate within what you have","Avoid quick loans for gifts and parties","Remember: January bills still come"),
  "Free guide: 7 Money Mistakes","robayerwealthlab.com/free-guide",
f"""DON'T BORROW FOR CHRISTMAS 🙅🏾

A few days of celebration shouldn't cost you months of repayments.

✅ Celebrate within what you have
✅ Avoid quick loans for gifts, outfits and parties
✅ Remember: rent, school fees and bills still come in January

Borrowing to spend on things that don't last is one of the money mistakes that keeps many people stuck.

Read about all 7 in our FREE guide, "The 7 Money Mistakes That Keep Many Ghanaians Broke":
👉 {U}/free-guide/

Have you ever started January broke because of December? 😅 👇🏾

#NoDebtChristmas {TAGS}"""),
 ("2-afternoon-government-bonds","Lunchtime lesson","Government bonds vs <em>T-bills</em>",
  O(("T-bills","Short term: up to one year"),("Bonds","Longer term: usually two years or more"))+P("Bonds usually pay interest at set intervals. Neither is risk-free."),
  "Read our government bonds guide","robayerwealthlab.com/investment-centre/government-bonds",
f"""GOVERNMENT BONDS vs TREASURY BILLS 📜

Both are ways of lending money to the Government of Ghana. The main difference is time.

🔹 T-BILLS: short term, up to one year
🔹 BONDS: longer term, usually two years or more, often paying interest at set intervals

Longer terms can mean different rates, but also more things that can change while your money is tied up.

⚠️ Government securities are not risk-free. Understand the terms before you invest.

Learn how government bonds work in Ghana:
👉 {U}/investment-centre/government-bonds/

Would you rather invest for months or for years? 👇🏾

#GovernmentBonds #InvestingInGhana {TAGS}"""),
 ("3-evening-gift-ideas","Let's talk","Meaningful gifts that <em>don't break the bank</em>",
  "What's the best low-cost gift you've ever given or received?"+P("Share yours below. Someone needs the idea this week."),
  "Get one better money tip every week, free","robayerwealthlab.com/newsletter",
f"""LET'S SHARE IDEAS 🎁

What's the best low-cost gift you've ever given or received?

A handwritten note, a home-cooked meal, your time, a book... 💛

Share yours below 👇🏾 Someone needs the idea this week.

Want a practical money tip in your inbox every week? Join our newsletter. It's free, always.
👉 {U}/newsletter/

#ChristmasGifts {TAGS}"""),
],
"2026-12-16": [
 ("1-morning-business-vs-personal","For business owners","Separate your <em>business</em> money from your personal money",
  L("Open a separate account or wallet for the business","Pay yourself a fixed amount","Record every sale and expense"),
  "Business Financial Advisory","robayerwealthlab.com/services/business-financial-advisory",
f"""BUSINESS OWNERS: SEPARATE YOUR MONEY 💼

One of the most common reasons small businesses struggle: business money and personal money are mixed together.

✅ Open a separate account or mobile money wallet for the business
✅ Pay yourself a fixed amount, like a salary
✅ Record every sale and every expense

That's how you find out whether your business is actually making a profit.

Need help with your business finances? See our Business Financial Advisory service:
👉 {U}/services/business-financial-advisory/

Tag a business owner who needs this 👇🏾

#SmallBusinessGhana {TAGS}"""),
 ("2-afternoon-gold-investing","Lunchtime lesson","Thinking of investing in <em>gold?</em>",
  L("Gold prices move up and down","Only buy from licensed, verifiable sources","Know how you'll store it and sell it later")+P("Be careful of \"cheap gold\" offers. Many are scams."),
  "Read our gold investing guide","robayerwealthlab.com/investment-centre/gold-investing",
f"""THINKING OF INVESTING IN GOLD? 🥇

Gold has a long history as a store of value. But before you buy:

📌 Gold prices go up AND down
📌 Only buy from licensed, verifiable sources
📌 Know how you'll store it safely, and how you'll sell it later

⚠️ Be very careful of "cheap gold" offers. Many are scams.

Learn the different ways people invest in gold, and the risks of each:
👉 {U}/investment-centre/gold-investing/

Would you ever invest in gold? Why or why not? 👇🏾

#GoldInvesting #InvestingInGhana {TAGS}"""),
 ("3-evening-myth-investing-gambling","Myth or fact?","\"Investing is the same as <em>gambling</em>\"",
  O(("Myth","Comment MYTH"),("Fact","Comment FACT")),
  "Learn how the Ghana Stock Exchange works","robayerwealthlab.com/investment-centre/ghana-stock-exchange",
f"""MYTH OR FACT? 🤔

"Investing is the same as gambling."

Comment MYTH or FACT 👇🏾

We'll share the answer tomorrow morning. 😉

Meanwhile, learn how the Ghana Stock Exchange really works in our free Investment Centre guide:
👉 {U}/investment-centre/ghana-stock-exchange/

#MythOrFact {TAGS}"""),
],
"2026-12-17": [
 ("1-morning-diversification","Morning money tip","Don't put all your eggs in <em>one basket</em>",
  "Answer: MYTH. Investing means owning or lending to real things. Spreading your money reduces risk:"+L("Different types of investment","Different companies or sectors","Different time frames"),
  "Investment Education services","robayerwealthlab.com/services/investment-education",
f"""DON'T PUT ALL YOUR EGGS IN ONE BASKET 🧺

Yesterday's answer: MYTH. ✅
Gambling depends on chance. Investing means owning part of a real business, or lending money in return for interest, based on research and a plan.

But all investments carry risk. One way to manage it is diversification: spreading your money across
📌 different types of investment
📌 different companies or sectors
📌 different time frames

If one does badly, the others can help balance it out.

Want to learn to invest with confidence? See our Investment Education services:
👉 {U}/services/investment-education/

#Diversification {TAGS}"""),
 ("2-afternoon-real-estate","Lunchtime lesson","Buying land? <em>Check first.</em>",
  L("Verify the title and search at the Lands Commission","Confirm who really owns it","Budget for documentation, legal fees and permits"),
  "Read our real estate investing guide","robayerwealthlab.com/investment-centre/real-estate-investing",
f"""BUYING LAND? CHECK FIRST 🏡

For many Ghanaians, land and property are the biggest investments they'll ever make. Protect yourself:

1️⃣ Do a search at the Lands Commission to verify the title
2️⃣ Confirm who really owns the land (and that only one person is selling it 😅)
3️⃣ Budget for the costs beyond the price: documentation, legal fees, building permits

A few weeks of checks can save you years of disputes.

Learn more about real estate investing in Ghana:
👉 {U}/investment-centre/real-estate-investing/

Have you or someone you know had a land dispute? 👇🏾

#RealEstateGhana {TAGS}"""),
 ("3-evening-best-money-decision","Let's talk","Your <em>best money decision</em> of 2026?",
  "Big or small, what money decision are you proudest of this year?"+P("Your answer could inspire someone else."),
  "Join the Robayer WealthLab community","robayerwealthlab.com/community",
f"""LET'S CELEBRATE 🎉

What's the BEST money decision you made in 2026?

Big or small: starting to save, clearing a debt, buying your first shares, saying no to an expensive outing... 💪🏾

Share it below 👇🏾 Your answer could inspire someone else.

Join the Robayer WealthLab community of Ghanaians learning to save, invest and decide better together:
👉 {U}/community/

#MoneyWins {TAGS}"""),
],
"2026-12-18": [
 ("1-morning-protect-january","Morning money tip","Protect <em>January</em> now",
  "January often feels like the longest month. Plan for it today:"+L("Set aside rent, fees and bills first","Plan your December spending from what's left","Write down one money goal for January"),
  "Plan your goals with our free Goal Planner","robayerwealthlab.com/goal-planner",
f"""PROTECT JANUARY NOW 📅

They say January is the longest month in Ghana. 😅

If you're paid this month, plan for January before you spend:
1️⃣ Set aside rent, school fees and bills FIRST
2️⃣ Plan your December spending from what's left
3️⃣ Write down one money goal for January

Turn that goal into a clear plan with our free Financial Goal Planner:
👉 {U}/goal-planner/

What's the biggest bill waiting for you in January? 👇🏾

#JanuaryReady {TAGS}"""),
 ("2-afternoon-choosing-broker","Lunchtime lesson","How to choose a <em>stockbroker</em>",
  L("Is the firm licensed by the SEC Ghana?","What fees do they charge?","How do you place orders and get statements?","How quickly do they respond?"),
  "Get the GSE beginner's guide","robayerwealthlab.com/books/understanding-the-ghana-stock-exchange",
f"""HOW TO CHOOSE A STOCKBROKER 🤝

To buy shares on the Ghana Stock Exchange, you go through a licensed brokerage firm. Ask these questions first:

1️⃣ Is the firm licensed by the SEC Ghana?
2️⃣ What fees and commissions do they charge?
3️⃣ How do you place orders and receive your statements?
4️⃣ How quickly do they respond when you need help?

Your broker is your partner in the market. Choose carefully.

Learn everything a beginner needs to know in our guide 📘
👉 {U}/books/understanding-the-ghana-stock-exchange/

#GhanaStockExchange #InvestingInGhana {TAGS}"""),
 ("3-evening-rate-your-year","Weekend check-in","Rate your 2026 <em>finances</em> from 1 to 10",
  "1 = \"I don't want to talk about it 😅\"<br>10 = \"I smashed my goals 💪🏾\""+P("Reply with your number."),
  "Want personal guidance? Request a consultation","robayerwealthlab.com/consultation",
f"""WEEKEND CHECK-IN 📊

On a scale of 1 to 10, how would you rate your finances in 2026?

1 = "I don't want to talk about it" 😅
10 = "I smashed my goals" 💪🏾

Reply with your number 👇🏾 No judgement.

If you'd like help making 2027 a better year, you can request a one-on-one consultation with Robayer WealthLab:
👉 {U}/consultation/

#YearInReview {TAGS}"""),
],
"2026-12-19": [
 ("1-morning-start-small","Morning money tip","You can start investing with <em>GH₵100</em>",
  "The best time to start is when you understand what you're doing, not when you're rich."+L("Learn the basics first","Start with a small amount","Add to it regularly"),
  "Get the book: Starting to Invest with GH₵100","robayerwealthlab.com/books/starting-to-invest-with-gh100",
f"""YOU CAN START INVESTING WITH GH₵100 💡

Many people wait until they "have money" to start investing.

But the best time to start is when you understand what you're doing, not when you're rich.

1️⃣ Learn the basics first
2️⃣ Start with a small amount you can afford
3️⃣ Add to it regularly

Our book "Starting to Invest with GH₵100" shows you how to take that first step with confidence 📘
👉 {U}/books/starting-to-invest-with-gh100/

What's stopping you from starting? 👇🏾

#StartSmall {TAGS}"""),
 ("2-afternoon-inflation","Lunchtime lesson","Why money under the <em>mattress</em> shrinks",
  "If prices rise by 20% in a year:"+S(("GH₵100","today"),("≈GH₵83","what it buys next year*"))+P("<span style=\"font-size:24px\">*Illustration only.</span>"),
  "See how investing could change that","robayerwealthlab.com/calculators/investment-growth",
f"""WHY MONEY UNDER THE MATTRESS SHRINKS 🛏️💸

Inflation means prices rise over time.

If prices rise by 20% in a year, GH₵100 next year buys only about what GH₵83 buys today. *

Your money didn't disappear. It just buys less.

That's why it helps to put savings somewhere that can grow, while understanding the risks.

* Illustration only. Inflation rates change.

See how regular savings could grow over time with our free Investment Growth Calculator:
👉 {U}/calculators/investment-growth/

#Inflation {TAGS}"""),
 ("3-evening-christmas-this-or-that","This or that","Christmas <em>edition</em>",
  O(("1","New outfit  or  save it?"),("2","Travel home  or  host?"),("3","Gift money  or  gifts?"),("4","Party  or  quiet day?")),
  "Got a money question? Ask our assistant","robayerwealthlab.com/ai-assistant",
f"""THIS OR THAT: CHRISTMAS EDITION 🎄

1️⃣ New outfit or save the money?
2️⃣ Travel home or host at your place?
3️⃣ Gift money or gift items?
4️⃣ Big party or quiet day?

Reply with your answers 👇🏾

Got a money question for the holidays? Ask the Robayer WealthLab Assistant, our financial education assistant:
👉 {U}/ai-assistant/

#ThisOrThat {TAGS}"""),
],
"2026-12-20": [
 ("1-morning-year-end-review","Morning money tip","Your <em>year-end</em> money review",
  L("How much did I earn this year?","How much did I save?","What did I spend the most on?","Did I reach my money goals?","What will I change in 2027?"),
  "Financial Education services","robayerwealthlab.com/services/financial-education",
f"""YOUR YEAR-END MONEY REVIEW 📝

Before 2026 ends, answer these 5 questions honestly:

1️⃣ How much did I earn this year?
2️⃣ How much did I save?
3️⃣ What did I spend the most on?
4️⃣ Did I reach my money goals?
5️⃣ What will I change in 2027?

Write the answers down. It's the starting point of every better financial year.

Want structured lessons to build your money skills? See our Financial Education services:
👉 {U}/services/financial-education/

#YearEndReview {TAGS}"""),
 ("2-afternoon-smart-goals","Lunchtime lesson","Set 2027 goals that <em>actually work</em>",
  "A vague goal: \"I want to save more.\"<br>A clear goal: \"I'll save GH₵200 every month for an emergency fund.\""+L("Specific","Measurable","Has a deadline"),
  "Start a learning path in our Learning Hub","robayerwealthlab.com/learn",
f"""SET 2027 GOALS THAT ACTUALLY WORK 🎯

❌ Vague: "I want to save more."
✅ Clear: "I'll save GH₵200 every month for my emergency fund, starting in January."

A good money goal is:
📌 Specific: what exactly will you do?
📌 Measurable: how much?
📌 Time-bound: by when?

Not sure where to start? Our Learning Hub organises our books, articles, calculators and tools into learning paths:
👉 {U}/learn/

Write your clearest 2027 money goal below 👇🏾

#2027Goals {TAGS}"""),
 ("3-evening-sunday-reset","Sunday money reset","One week to <em>Christmas</em>",
  "This week: December budgets, fixed deposits, bonds, gold, land, diversification, inflation and goal-setting.",
  "Build better habits with 1-on-1 coaching","robayerwealthlab.com/services/personal-financial-coaching",
f"""SUNDAY MONEY RESET 🗓️

One week to Christmas! 🎄

This week we talked about:
✅ Making a December budget
✅ Fixed deposits and government bonds
✅ Gold and land: check before you buy
✅ Not putting all your eggs in one basket
✅ Inflation
✅ Setting clear 2027 goals

Which one was most useful to you? 👇🏾

If you want help sticking to your goals in 2027, our Personal Financial Coaching helps you build budgeting, saving and goal-tracking habits that last:
👉 {U}/services/personal-financial-coaching/

#SundayReset {TAGS}"""),
],
}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "_common_tail.py")).read())
