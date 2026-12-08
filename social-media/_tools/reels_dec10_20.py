# Reel specs for 10-20 Dec 2026, one per approved daily post (same topics, same facts).
# Slide types: hook(tag,h,say) / list(h,say,items[(text,say)]) / big(h,p,say) / cta(h,btn,small,say)
import json, os
def hook(tag,h,say): return {"type":"hook","tag":tag,"h":h,"say":say}
def lst(h,items,say=""): return {"type":"list","h":h,"say":say,"items":[{"t":t,"say":s} for t,s in items]}
def big(h,p,say): return {"type":"big","h":h,"p":p,"say":say}
def cta(h,btn,small,say): return {"type":"cta","h":h,"btn":btn,"small":small,"say":say}
U="robayerwealthlab.com"
R={}
R["2026-12-10/1"]=[hook("MONEY TIP","Build your <em>emergency fund</em> first","Before you invest a single cedi, build your emergency fund."),
 lst("What is it for?",[("A hospital bill","A hospital bill."),("Losing your job","Losing your job."),("An urgent repair","Or an urgent repair.")],"It's money kept only for real emergencies."),
 lst("How much?",[("Start: <b>1 month</b> of expenses","Start with one month of expenses."),("Then: <b>3 months</b>","Then build to three months."),("Goal: <b>3 to 6 months</b>","Over time, aim for three to six months.")]),
 cta("Keep it <em>separate</em> from spending money","Do you have one yet? 👇","Yes · Not yet · Working on it","Keep it safe, and separate from your spending money. Do you have one yet? Tell us in the comments.")]
R["2026-12-10/2"]=[hook("DIVIDENDS","Get paid for <em>owning shares</em>","Did you know you can get paid just for owning shares?"),
 lst("How dividends work",[("The company makes a profit","The company makes a profit."),("It shares part with shareholders","It may share part of that profit with its shareholders."),("That payment is a <em>dividend</em>","And that payment is called a dividend.")]),
 big("Never <em>guaranteed</em>","Not every company pays dividends, and payments can change.","But remember, not every company pays dividends, and they are never guaranteed."),
 cta("Learn how the <em>GSE</em> works","Get our beginner's guide 📘",U,"Learn how the Ghana Stock Exchange really works, with our beginner's guide.")]
R["2026-12-10/3"]=[hook("LET'S TALK 💬","What did your family teach you about <em>money?</em>","What's one thing your parents or family taught you about money?"),
 lst("Maybe it was…",[("“Always save something”","Always save something."),("“Never borrow”","Never borrow."),("Or something you had to <em>unlearn</em> 😅","Or maybe something you've had to unlearn.")]),
 cta("Share yours 👇","Comment your lesson","Let's learn from one another","The lessons we grew up with shape how we spend today. Share yours in the comments.")]
R["2026-12-11/1"]=[hook("THE PAYDAY MISTAKE","Payday feels great… <em>until a week later</em> 😅","Payday feels great, until a week later."),
 big("Spending first, saving <em>“later”</em>","One of the most common money mistakes.","The mistake? Spending first, and planning to save later."),
 lst("Try this instead",[("Before payday: <b>plan</b> where it goes","Before payday, decide where the money will go."),("On payday: <b>save first</b>","On payday, move your savings first."),("After: <b>spend from your plan</b>","After that, spend from your plan.")]),
 cta("How many days does your <em>salary last?</em>","Tell us 👇","Free guide: "+U+"/free-guide","Be honest. How many days does your salary last? Tell us below.")]
R["2026-12-11/2"]=[hook("MONEY MARKET FUNDS","What is a <em>money market fund?</em>","What exactly is a money market fund?"),
 big("Many investors, <em>one pool</em>","Invested in short-term, lower-risk instruments like T-bills and fixed deposits.","It pools money from many investors, and invests it in short term, lower risk things like treasury bills and fixed deposits."),
 lst("Many Ghanaians use them for",[("Emergency savings","Emergency savings."),("Short-term goals","Short term goals."),("Earning more than a savings account","And earning more than a regular savings account.")]),
 cta("Lower risk is not <em>no risk</em>","Compare before you invest",U,"But lower risk doesn't mean no risk. Compare returns and fees before you invest.")]
R["2026-12-11/3"]=[hook("WEEKEND CHECK-IN","How much do you spend on a <em>weekend?</em>","Weekend check in! How much do you usually spend on a weekend?"),
 lst("Pick one",[("A · Less than GH₵100","A. Less than one hundred cedis."),("B · GH₵100 to GH₵300","B. One hundred to three hundred cedis."),("C · More than GH₵300","C. More than three hundred."),("D · I honestly don't know 😅","Or D. I honestly don't know.")]),
 cta("No judgement 😄","Comment A, B, C or D 👇","","No judgement here. Comment your letter below.")]
R["2026-12-12/1"]=[hook("START EARLY","GH₵100 a month for <em>10 years</em>","What happens if you save one hundred cedis a month, for ten years?"),
 lst("The numbers",[("You put in: <b>GH₵12,000</b>","You put in twelve thousand cedis."),("At 10% a year*: <em>about GH₵20,500</em>","At ten percent a year, it could grow to about twenty thousand five hundred cedis.")]),
 big("That's <em>compound interest</em>","*Illustration only. Real returns vary and are not guaranteed.","That extra is compound interest. This is only an illustration, and returns are not guaranteed."),
 cta("Start early. <em>Let it work.</em>","What age did you start saving? 👇","Free calculator: "+U,"The earlier you start, the longer compounding works for you. What age did you start saving?")]
R["2026-12-12/2"]=[hook("PENSIONS","Ghana's pension system in <em>3 tiers</em>","Do you understand Ghana's three tier pension system?"),
 lst("The 3 tiers",[("<b>Tier 1:</b> basic national scheme (SSNIT)","Tier one is the basic national scheme, managed by S S N I T."),("<b>Tier 2:</b> mandatory, private trustees","Tier two is mandatory, managed by private trustees."),("<b>Tier 3:</b> voluntary extra savings","Tier three is voluntary. Extra savings you choose to make.")]),
 cta("Checked your <em>SSNIT statement?</em>","Tell us 👇",U,"Retirement comes faster than we think. Have you ever checked your S S N I T statement?")]
R["2026-12-12/3"]=[hook("THIS OR THAT ⚡","Quick-fire <em>money choices</em>","Quick fire. This, or that?"),
 lst("Choose fast",[("Car now or <em>land first?</em>","Car now, or land first?"),("Rent or <em>build?</em>","Rent, or build?"),("Shares or <em>T-bills?</em>","Shares, or treasury bills?"),("Big wedding or <em>big savings?</em>","Big wedding, or big savings?")]),
 cta("Drop your answers 👇","e.g. Land, Build, Shares, Savings","","Drop your four answers in the comments.")]
R["2026-12-13/1"]=[hook("GH₵10 CHALLENGE","Day 7! 🎉","Day seven of the ten cedi challenge!"),
 lst("If you saved GH₵10 a day",[("This week: <em>GH₵70</em>","This week, you've saved seventy cedis."),("In a year: <em>GH₵3,650</em>","Keep going for a year, and that's three thousand, six hundred and fifty cedis.")]),
 lst("Did you finish?",[("✅ Done!","Did you finish?"),("🔄 Partly","Partly?"),("😅 Starting again Monday","Or starting again on Monday?")]),
 cta("Small money. <em>Big futures.</em>","Comment your answer 👇","","Tell us in the comments. Small money builds big futures.")]
R["2026-12-13/2"]=[hook("WORKSHOPS","Bring money lessons to <em>your group</em>","Is your church, company, or youth group ready to talk about money?"),
 lst("Our practical workshops cover",[("Budgeting and saving","Budgeting and saving."),("Investing basics in Ghana","Investing basics in Ghana."),("A custom topic for your group","Or a custom topic for your group.")]),
 cta("Learning together <em>works</em>","Request a workshop",U,"We run practical financial literacy workshops. Tag someone who'd want this for their group.")]
R["2026-12-13/3"]=[hook("SUNDAY MONEY RESET","This week we <em>learned</em>…","Sunday money reset. Here's what we covered this week."),
 lst("This week",[("Paying yourself first","Paying yourself first."),("Treasury bills & emergency funds","Treasury bills, and emergency funds."),("Dividends & money market funds","Dividends, and money market funds."),("Ghana's pension tiers","And Ghana's pension tiers.")]),
 cta("What will you do <em>differently?</em>","Tell us 👇","","Which lesson helped you most? And what's one thing you'll do differently next week?")]
R["2026-12-14/1"]=[hook("DECEMBER 🎄","Budget <em>before</em> you celebrate","December is the month money disappears fastest."),
 lst("Before the celebrations",[("List every December cost","List every December cost. Gifts, travel, food, and parties."),("Set a limit for each one","Set a limit for each one."),("Keep January's money <em>untouched</em>","And keep January's rent, school fees and bills untouched.")]),
 cta("Don't let December <em>borrow from January</em>","Biggest December expense? 👇","","Enjoy December, but don't let it borrow from January. What's your biggest December expense?")]
R["2026-12-14/2"]=[hook("FIXED DEPOSITS","What is a <em>fixed deposit?</em>","What is a fixed deposit?"),
 big("Fixed time. <em>Agreed rate.</em>","You place money with a bank for a set period, at an interest rate agreed at the start.","You place money with a bank for a fixed period, at an interest rate agreed at the start."),
 lst("Know this",[("Your money is locked for the term","Your money is locked for the term."),("You earn the agreed interest","You earn the agreed interest at the end."),("Early withdrawal can cost you","And withdrawing early may cost you some of that interest.")]),
 cta("Licensed by the <em>Bank of Ghana?</em>","Ever used one? 👇",U,"Always check the institution is licensed by the Bank of Ghana. Have you ever used a fixed deposit?")]
R["2026-12-14/3"]=[hook("BE HONEST 👀","How much will Christmas <em>cost you?</em>","Be honest. How much will Christmas cost you this year?"),
 lst("Pick one",[("A · Less than GH₵500","A. Less than five hundred cedis."),("B · GH₵500 to GH₵1,500","B. Five hundred, to one thousand five hundred."),("C · More than GH₵1,500","C. More than one thousand five hundred."),("D · Don't ask me 😅","Or D. Don't ask me.")]),
 cta("Tip for next year","Budget ÷ 12 = save monthly from January","","Here's a tip for next year. Divide your Christmas budget by twelve, and save that every month from January.")]
R["2026-12-15/1"]=[hook("CHRISTMAS","Don't <em>borrow</em> for Christmas 🙅🏾","A few days of celebration shouldn't cost you months of repayments."),
 lst("Instead",[("Celebrate within what you have","Celebrate within what you have."),("Avoid quick loans for gifts & parties","Avoid quick loans for gifts, outfits, and parties."),("January bills still come","And remember, January bills still come.")]),
 cta("Ever started January <em>broke?</em> 😅","Tell us 👇","Free guide: "+U+"/free-guide","Have you ever started January broke because of December? Tell us below.")]
R["2026-12-15/2"]=[hook("BONDS vs T-BILLS","What's the <em>difference?</em>","Government bonds, or treasury bills? What's the difference?"),
 big("Both lend to the <em>Government of Ghana</em>","The main difference is time.","Both are ways of lending money to the Government of Ghana. The main difference is time."),
 lst("Time is the difference",[("<b>T-bills:</b> up to one year","Treasury bills are short term, up to one year."),("<b>Bonds:</b> usually 2 years or more","Bonds are longer, usually two years or more."),("Bonds often pay interest at set intervals","And bonds often pay interest at set intervals.")]),
 cta("Not <em>risk-free</em>. Know the terms.","Months or years? 👇",U,"They are not risk free, so understand the terms. Would you rather invest for months, or for years?")]
R["2026-12-15/3"]=[hook("LET'S SHARE IDEAS 🎁","Best <em>low-cost gift</em> you've given or received?","What's the best low cost gift you've ever given, or received?"),
 lst("Ideas",[("A handwritten note","A handwritten note."),("A home-cooked meal","A home cooked meal."),("Your time 💛","Your time."),("A good book","Or a good book.")]),
 cta("Someone needs your idea","Share below 👇","","Share yours below. Someone needs the idea this week.")]
R["2026-12-16/1"]=[hook("BUSINESS OWNERS 💼","Separate your <em>money</em>","Business owners, this one is for you."),
 big("Mixed money <em>hides the truth</em>","Is your business really making a profit?","When business money and personal money are mixed, you can't tell if the business is really making a profit."),
 lst("Do this",[("Separate account or MoMo wallet","Open a separate account, or mobile money wallet."),("Pay yourself a fixed salary","Pay yourself a fixed amount, like a salary."),("Record every sale & expense","And record every sale, and every expense.")]),
 cta("Tag a business owner 👇","Business Financial Advisory",U,"Tag a business owner who needs this.")]
R["2026-12-16/2"]=[hook("GOLD 🥇","Thinking of investing in <em>gold?</em>","Thinking of investing in gold? Read this first."),
 lst("Before you buy",[("Prices go up <em>and</em> down","Gold prices go up, and down."),("Buy only from licensed sources","Only buy from licensed, verifiable sources."),("Plan how you'll store and sell it","Know how you'll store it, and how you'll sell it later.")]),
 cta("Beware “cheap gold” <em>scams</em> ⚠️","Would you invest in gold? 👇",U,"And be very careful of cheap gold offers. Many are scams. Would you ever invest in gold?")]
R["2026-12-16/3"]=[hook("MYTH OR FACT? 🤔","“Investing is the same as <em>gambling</em>.”","Myth, or fact? Investing is the same as gambling."),
 big("What do <em>you</em> think?","We'll share the answer tomorrow morning 😉","What do you think? We'll share the answer tomorrow morning."),
 cta("Comment <em>MYTH</em> or <em>FACT</em> 👇","Answer tomorrow 😉","","Comment myth, or fact, below.")]
R["2026-12-17/1"]=[hook("ANSWER: MYTH ✅","Don't put all your eggs in <em>one basket</em> 🧺","Yesterday's answer: myth! Investing is based on research and a plan, not chance."),
 big("Every investment has <em>risk</em>","Diversification helps you manage it.","But every investment carries risk. One way to manage it is diversification."),
 lst("Spread your money across",[("Different types of investment","Different types of investment."),("Different companies or sectors","Different companies or sectors."),("Different time frames","And different time frames.")]),
 cta("If one falls, others <em>balance it</em>","Learn to invest with confidence",U,"If one does badly, the others can help balance it out.")]
R["2026-12-17/2"]=[hook("BUYING LAND? 🏡","Check <em>before</em> you buy","Buying land in Ghana? Check first."),
 lst("Protect yourself",[("Search at the <b>Lands Commission</b>","Do a search at the Lands Commission to verify the title."),("Confirm the real owner","Confirm who really owns the land, and that only one person is selling it."),("Budget beyond the price","Budget for documents, legal fees, and building permits.")]),
 cta("A few weeks of checks save <em>years of disputes</em>","Had a land dispute? 👇",U,"A few weeks of checks can save you years of disputes.")]
R["2026-12-17/3"]=[hook("LET'S CELEBRATE 🎉","Your <em>best money decision</em> this year?","What was the best money decision you made this year?"),
 lst("Big or small",[("Starting to save","Starting to save."),("Clearing a debt","Clearing a debt."),("Buying your first shares","Buying your first shares."),("Saying no to an expensive outing 💪🏾","Or saying no to an expensive outing.")]),
 cta("Inspire someone","Share it below 👇","","Share it below. Your answer could inspire someone else.")]
R["2026-12-18/1"]=[hook("JANUARY 📅","Protect <em>January</em> now","They say January is the longest month in Ghana."),
 lst("If you're paid this month",[("Rent, fees & bills <em>first</em>","Set aside rent, school fees and bills first."),("Plan December from what's left","Plan your December spending from what's left."),("Write one January money goal","And write down one money goal for January.")]),
 cta("Biggest bill waiting in <em>January?</em>","Tell us 👇","Free goal planner: "+U,"What's the biggest bill waiting for you in January?")]
R["2026-12-18/2"]=[hook("STOCKBROKERS 🤝","How to choose a <em>stockbroker</em>","Want to buy shares on the Ghana Stock Exchange? You need a licensed broker. Ask these questions first."),
 lst("Ask first",[("Licensed by <b>SEC Ghana?</b>","Is the firm licensed by the S E C Ghana?"),("What fees and commissions?","What fees and commissions do they charge?"),("How do orders & statements work?","How do you place orders, and receive statements?"),("How fast do they respond?","And how quickly do they respond?")]),
 cta("Your broker is your <em>partner</em>","Read our GSE beginner's guide 📘",U,"Your broker is your partner in the market. Choose carefully.")]
R["2026-12-18/3"]=[hook("WEEKEND CHECK-IN 📊","Rate your <em>finances this year</em>, 1 to 10","On a scale of one to ten, how would you rate your finances this year?"),
 lst("Your scale",[("1 = “Don't ask” 😅","One means, I don't want to talk about it."),("10 = “I smashed my goals” 💪🏾","Ten means, I smashed my goals.")]),
 cta("No judgement","Reply with your number 👇","","Reply with your number. No judgement.")]
R["2026-12-19/1"]=[hook("START SMALL 💡","Start investing with <em>GH₵100</em>","You don't need to be rich to start investing. You can start with one hundred cedis."),
 lst("How to begin",[("Learn the basics first","Learn the basics first."),("Start with what you can afford","Start with a small amount you can afford."),("Add to it regularly","And add to it regularly.")]),
 cta("What's stopping you? 👇","Book: Starting to Invest with GH₵100 📘",U,"Our book, Starting to Invest with one hundred cedis, shows you how. So, what's stopping you?")]
R["2026-12-19/2"]=[hook("INFLATION 🛏️","Why money under the mattress <em>shrinks</em>","Why does money under the mattress shrink?"),
 big("GH₵100 buys like <em>GH₵83</em>","If prices rise 20% in a year. *Illustration only.","If prices rise by twenty percent in a year, one hundred cedis next year buys only what eighty three cedis buys today."),
 big("It didn't disappear. <em>It buys less.</em>","Keep savings where they can grow, and understand the risks.","Your money didn't disappear. It just buys less. That's why savings should be somewhere they can grow."),
 cta("Small money. <em>Big futures.</em>","Try our free growth calculator",U,"Try our free investment growth calculator.")]
R["2026-12-19/3"]=[hook("THIS OR THAT 🎄","Christmas <em>edition</em>","This or that? Christmas edition!"),
 lst("Choose",[("New outfit or <em>save it?</em>","New outfit, or save the money?"),("Travel home or <em>host?</em>","Travel home, or host at your place?"),("Gift money or <em>gift items?</em>","Gift money, or gift items?"),("Big party or <em>quiet day?</em>","Big party, or quiet day?")]),
 cta("Your answers 👇","Comment all four","","Drop your answers in the comments.")]
R["2026-12-20/1"]=[hook("YEAR-END REVIEW 📝","5 questions before <em>the year ends</em>","Before the year ends, answer these five questions honestly."),
 lst("Be honest",[("How much did I earn?","How much did I earn?"),("How much did I save?","How much did I save?"),("What did I spend most on?","What did I spend the most on?"),("Did I reach my goals?","Did I reach my goals?"),("What will I change in 2027?","And what will I change next year?")]),
 cta("Write them <em>down</em>","The start of a better year",U,"Write your answers down. It's the starting point of every better financial year.")]
R["2026-12-20/2"]=[hook("2027 GOALS 🎯","Set goals that <em>actually work</em>","Set money goals that actually work."),
 lst("Vague vs clear",[("❌ “I want to save more.”","Vague: I want to save more."),("✅ “GH₵200 a month for my emergency fund, from January.”","Clear: I'll save two hundred cedis every month for my emergency fund, starting in January.")]),
 lst("A good goal is",[("<b>Specific</b>: what exactly?","Specific."),("<b>Measurable</b>: how much?","Measurable."),("<b>Time-bound</b>: by when?","And time bound.")]),
 cta("Your clearest <em>2027 goal</em> 👇","Comment below","","Write your clearest money goal for next year in the comments.")]
R["2026-12-20/3"]=[hook("SUNDAY MONEY RESET","One week to <em>Christmas!</em> 🎄","Sunday money reset. One week to Christmas!"),
 lst("This week we covered",[("December budgets","December budgets."),("Fixed deposits & bonds","Fixed deposits, and bonds."),("Gold & land: check first","Gold and land."),("Diversification & inflation","Diversification, and inflation.")]),
 cta("Which was most <em>useful?</em>","Tell us 👇","","Which one was most useful to you? Tell us below.")]
out=os.path.join(os.path.dirname(__file__),'reels_dec10_20.json'); json.dump(R,open(out,'w'),ensure_ascii=False,indent=0); print(len(R),'reels ->',out)
