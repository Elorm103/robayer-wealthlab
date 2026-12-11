# Reel specs for 21-27 Dec 2026, one per approved daily post (same topics, same facts).
# Kept short (about 20-30 s) for better watch-through.
# Slide types: hook(tag,h,say) / list(h,say,items[(text,say)]) / big(h,p,say) / cta(h,btn,small,say)
import json, os
def hook(tag,h,say): return {"type":"hook","tag":tag,"h":h,"say":say}
def lst(h,items,say=""): return {"type":"list","h":h,"say":say,"items":[{"t":t,"say":s} for t,s in items]}
def big(h,p,say): return {"type":"big","h":h,"p":p,"say":say}
def cta(h,btn,small,say): return {"type":"cta","h":h,"btn":btn,"small":small,"say":say}
U="robayerwealthlab.com"
R={}
R["2026-12-21/1"]=[hook("4 DAYS TO CHRISTMAS 🎄","The market wants you to <em>overspend</em>","Shops and markets are designed to make you buy more than you planned."),
 lst("Protect your pocket",[("Write your list <b>before</b> you leave home","Write your list before you leave home."),("Set a budget for each item","Set a budget for each item."),("Leave the extras for another day","And leave the nice to have extras for another day.")]),
 cta("Free guide: <em>7 money mistakes</em>","List person or see-and-buy? 👇",U+"/free-guide","Get our free guide on the seven money mistakes that keep many Ghanaians broke. Are you a list person, or a see and buy person?")]
R["2026-12-21/2"]=[hook("INVESTING IN GHANA 🇬🇭","<em>10 ways</em> to invest in Ghana","Here are ten ways to invest in Ghana."),
 lst("Your options",[("Shares · T-bills · Bonds","Shares, treasury bills, and government bonds."),("Fixed deposits · Mutual funds","Fixed deposits, and mutual funds."),("Money market · Real estate · Gold","Money market funds, real estate, and gold."),("Pensions · Emergency fund","Pensions, and your emergency fund.")]),
 big("Each one is <em>different</em>","Different risks, time frames and costs.","Each one has different risks, time frames, and costs. Understand them before you decide."),
 cta("Free <em>Ghana Investment Centre</em>","Which one next? 👇",U+"/investment-centre","Our free Ghana Investment Centre explains each one in plain language. Which should we explain next?")]
R["2026-12-21/3"]=[hook("LET'S TALK 💬","What are you spending <em>most</em> on this Christmas?","What's the one thing you're spending the most on this Christmas?"),
 lst("Pick one",[("🍗 Food · 👗 Clothes","Food? Clothes?"),("🎁 Gifts · 🚌 Travelling home","Gifts? Travelling home?"),("⛪ Church & family contributions","Or church and family contributions?")]),
 cta("Tell us 👇","Comment your answer","Free weekly tips: "+U+"/newsletter","Tell us below. And join our free newsletter for weekly money tips.")]
R["2026-12-22/1"]=[hook("BONUS SEASON 💰","Got a bonus? <em>Save some first</em>","Got an end of year bonus or gift money? Save some first."),
 lst("Before you spend it",[("Decide how much to save","Decide how much to save, even a small portion."),("Move it <b>away</b> from spending money","Move it somewhere separate from your spending money."),("Enjoy the rest, guilt-free 🎉","Then enjoy the rest, guilt free.")]),
 cta("Free <em>Savings Goal</em> calculator","See how fast you'll get there",U+"/calculators","Try our free savings goal calculator, and see how quickly you could reach your goal.")]
R["2026-12-22/2"]=[hook("GIFT IDEA 🎁👶🏾","The best gift for a child? <em>A head start</em>","The best gift for a child? A head start."),
 lst("GH₵50 a month from birth",[("Put in: <b>GH₵10,800</b> over 18 years","Fifty cedis a month for eighteen years is ten thousand, eight hundred cedis."),("At 10% a year: about <em>GH₵30,000</em>*","At ten percent a year, it could grow to about thirty thousand cedis.")]),
 big("Time does the <em>work</em>","*Illustration only. Real returns vary and are not guaranteed.","That's the power of starting early. This is only an illustration, real returns vary."),
 cta("Try your own <em>numbers</em>","Free compound interest calculator",U+"/calculators","Try your own numbers with our free compound interest calculator.")]
R["2026-12-22/3"]=[hook("MYTH OR FACT? 🤔","“Saving is only for people who <em>earn a lot</em>”","Myth or fact? Saving money is only for people who earn a lot."),
 cta("<em>MYTH</em> or <em>FACT?</em>","Comment your answer 👇","Answer tomorrow morning 😉","Comment myth, or fact. We'll share the answer tomorrow morning.")]
R["2026-12-23/1"]=[hook("ANSWER: MYTH ✅","Saving is a <em>habit</em>, not an income level","Yesterday's answer: myth. Saving is a habit, not an income level."),
 lst("Build the habit",[("Start with any amount, even <b>GH₵5</b>","Start with any amount, even five cedis."),("Save on the <b>same day</b> every week","Save on the same day every week."),("Increase it when your income grows","And increase it whenever your income grows.")]),
 cta("Need help <em>sticking</em> to it?","Personal financial coaching",U+"/services","Want help building habits that stick? Check out our personal financial coaching.")]
R["2026-12-23/2"]=[hook("SCAM ALERT ⚠️","Scammers are busy in <em>December</em> too","Scammers are busy in December too. Protect yourself."),
 lst("Protect yourself",[("Never share your MoMo <b>PIN</b> or codes","Never share your mobile money PIN or codes, even with someone claiming to be from your network."),("“Wrong transfer”? <b>Check your balance</b> first","Got a wrong transfer message? Check your own balance first."),("Too-good-to-be-true deals? <em>Walk away</em>","And be careful of deals that look too good to be true.")]),
 cta("<em>Share</em> this with someone","Send it to your family 🙏🏾",U+"/blog","Share this with someone who needs the reminder.")]
R["2026-12-23/3"]=[hook("LET'S TALK 💬","Travelling home for <em>Christmas?</em> 🚌✈️","Are you travelling home for Christmas this year?"),
 big("Where will you be? 🇬🇭","Let's see how many regions we cover!","Tell us where you'll be spending Christmas. Let's see how many regions we cover!"),
 cta("Safe <em>travels</em> 💚","Comment your town 👇","Set a travel budget before you go 😉","Safe travels, and remember to set a travel budget before you go.")]
R["2026-12-24/1"]=[hook("CHRISTMAS EVE 🎄","Enjoy Christmas. Keep <em>January's money</em> safe","Enjoy Christmas fully, but keep January's money safe."),
 lst("Don't touch",[("🏠 Rent","Rent."),("🎒 School fees","School fees."),("🚌 Transport to work","Transport to work."),("💡 January bills","And bills due in January.")]),
 cta("No regrets on <em>5th January</em> 😅","Free goal planner",U+"/goal-planner","The best Christmas is one you don't regret on the fifth of January.")]
R["2026-12-24/2"]=[hook("LAST-MINUTE GIFT 🎁📘","A gift that <em>grows</em> after Christmas","Still looking for a last minute gift? Give one that grows after Christmas."),
 lst("Give the knowledge to invest",[("A beginner's guide to the <b>GSE</b>","A beginner's guide to the Ghana Stock Exchange."),("Own a piece of Ghana's <em>biggest companies</em>","How to own a piece of Ghana's biggest companies."),("eBook: <b>delivered instantly</b> 😉","It's an e-book, so it's delivered instantly. No traffic, no queues.")]),
 cta("<em>Understanding</em> the Ghana Stock Exchange","Get it now 📘",U+"/books","Understanding the Ghana Stock Exchange. Get it now.")]
R["2026-12-24/3"]=[hook("HAPPY CHRISTMAS EVE 🎄✨","Thank you for <em>growing</em> with us","Happy Christmas Eve! Thank you for learning, saving, and growing with us this year."),
 big("Tonight, <em>rest</em> 💚💛","Celebrate. Enjoy the people you love.","Tonight, rest. Celebrate. Enjoy the people you love."),
 cta("Where small money builds <em>big futures</em>","Our eBooks for Ghana 📘",U+"/books","And when you're ready to start the new year strong, our e-books are here for you.")]
R["2026-12-25/1"]=[hook("MERRY CHRISTMAS! 🎄🎉","Merry Christmas from <em>Robayer WealthLab</em>","Merry Christmas from all of us at Robayer WealthLab!"),
 big("A joyful, <em>peaceful</em> Christmas","May the new year bring growth in every area of your life, including your finances. 💚💛","May the coming year bring growth in every area of your life, including your finances."),
 cta("Enjoy today with the people you <em>love</em>","Free tools & guides",U,"Enjoy today with the people you love.")]
R["2026-12-25/2"]=[hook("CHRISTMAS 💛","The best gifts <em>aren't bought</em>","The best gifts aren't bought."),
 lst("Like…",[("⏳ Time with family","Time with family."),("💪🏾 Good health","Good health."),("😌 Peace of mind","Peace of mind."),("📚 Knowledge that lasts","And knowledge that lasts a lifetime.")]),
 cta("Money <em>protects</em> these, not replaces them","What are you grateful for? 👇",U+"/resources","Money is a tool to protect these things, not to replace them. What are you most grateful for this Christmas?")]
R["2026-12-25/3"]=[hook("LET'S TALK 💬🎄","Best gift or best <em>moment</em> today?","What's the best gift you received today, or the best moment you had?"),
 cta("Big or small, <em>share it</em> 👇","Comment below","Free weekly tips: "+U+"/newsletter","Big or small, share it below.")]
R["2026-12-26/1"]=[hook("BOXING DAY 🎁","Take <em>5 minutes</em> today","Happy Boxing Day! Now that the celebrations have calmed down, take five minutes today."),
 lst("Quick check",[("Check your MoMo & bank balances","Check your mobile money and bank balances."),("Add up what you spent","Add up what you spent over Christmas."),("Compare with your budget","And compare it with your budget.")]),
 cta("No judgement, just <em>awareness</em>","Free planning calculators",U+"/calculators","No judgement, just awareness. It's the first step to a better next December.")]
R["2026-12-26/2"]=[hook("PARENTS 🎒","<em>School fees</em> are coming","Parents, January school fees are coming right after the most expensive month of the year."),
 lst("Get ahead of it",[("Find out the <b>exact fees</b> now","Find out the exact fees now."),("List books, uniforms, transport","List the other costs: books, uniforms, and transport."),("Set the money <em>aside</em> first","And set the money aside before New Year spending begins.")]),
 cta("Plan your <em>family's</em> finances","Financial education",U+"/services","Want structured lessons on planning your family's finances? Check out our financial education services.")]
R["2026-12-26/3"]=[hook("BE HONEST 👀","How was your <em>Christmas spending?</em>","Be honest. How was your Christmas spending this year?"),
 lst("Pick one",[("A. Stayed on budget 💪🏾","A. Stayed on budget."),("B. A little over","B. A little over."),("C. Way over 😅","C. Way over."),("D. What budget? 🤣","D. What budget?")]),
 cta("Reply <em>A, B, C</em> or <em>D</em> 👇","Comment below",U+"/consultation","Reply below. And if you want help making next year your strongest yet, book a consultation.")]
R["2026-12-27/1"]=[hook("5 DAYS TO 2027 ✍🏾","Write your <em>money goals</em> today","Five days to twenty twenty seven. Don't wait for January. Write your money goals today."),
 lst("Write three",[("💰 One <b>savings</b> goal","One savings goal. How much, and by when?"),("📉 One <b>debt or spending</b> goal","One debt or spending goal."),("📈 One <b>learning or investing</b> goal","And one learning or investing goal.")]),
 cta("Share <em>one goal</em> 👇","Free goal planner",U+"/goal-planner","Goals written down are easier to keep. Share one of yours below.")]
R["2026-12-27/2"]=[hook("2027 📈","Start investing in 2027, the <em>smart way</em>","Want twenty twenty seven to be the year you finally start investing? Follow this order."),
 lst("The order",[("1. Build your <b>emergency fund</b>","First, build your emergency fund."),("2. Learn each investment & its risks","Second, learn how each investment works, and its risks."),("3. Start <em>small</em>, stay consistent","Third, start small, and stay consistent.")]),
 cta("You don't need a lot. You need a <em>plan</em>","Small Cedis, Big Wealth 📘",U+"/books","You don't need a lot of money. You need a plan. Our book, Small Cedis, Big Wealth, shows you the first step.")]
R["2026-12-27/3"]=[hook("SUNDAY MONEY RESET 🗓️","What a <em>week!</em> 🎄","Sunday money reset. What a week!"),
 lst("We covered",[("Christmas shopping & bonuses","Christmas shopping, and saving bonuses."),("Scams & gifts that grow","Scams, and gifts that grow."),("Planning for 2027","And planning for twenty twenty seven.")]),
 cta("Which tip goes into <em>2027</em> with you?","Tell us 👇","Team or church kick-off? "+U+"/services","Which tip will you take into the new year? Tell us below.")]
out=os.path.join(os.path.dirname(__file__),'reels_dec21_27.json'); json.dump(R,open(out,'w'),ensure_ascii=False,indent=0); print(len(R),'reels ->',out)
