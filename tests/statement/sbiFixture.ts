// Synthetic SBI account statement text in the layout of SBI's WhatsApp PDF statement (as extracted by a PDF
// text tool): made-up names, references, amounts. Rows wrap over lines; a row is split by a page break.
export const SBI_STATEMENT = `Registered Branch Code: 01234 Thank you for choosing WhatsApp Banking services of State Bank of India
Mr. RAVI  KUMAR
12 SOME ROAD
Statement of Mr. RAVI  KUMAR (A/c-xxxxxxxxxxxxxx456) between 01/06/2026 to 28/11/2026
Account Number : xxxxxxxxxxxxxx456
Balance as on 28-11-2026 : 9000.00
Txn Date Value Date Description Debit Credit Balance
01-06-2026 01-06-2026 WDL TFR
UPI/DR/111111111111/SHOPKEEP/PUNB/s
hopkeeper/UPI   0011111111111 AT 01234
SOME BRANCH CITY
120.00 5,000.00
02-06-2026 02-06-2026 WDL TFR   UPI/DR/222222222222/ZOMATO/HDFC/pay
zomato@/UPI   0011111111111 AT 01234
SOME BRANCH CITY
250.50 4,749.50
03-06-2026 03-06-2026 DEP TFR   IMPS/333333333333/ICI-XX123-
RAVI KUM/Salary   0011111111111 AT
01234 SOME BRANCH CITY
50,000.00 54,749.50
04-06-2026 04-06-2026 WDL TFR   UPI/DR/444444444444/ICCL -
M/HDFC/groww.iccl/Indi   0011111111111
AT 01234 SOME BRANCH CITY
2,000.00 52,749.50
**This is computer generated statement and does not require a signature.**
Statement of Mr. RAVI  KUMAR (A/c-xxxxxxxxxxxxxx456) between 01/06/2026 to 28/11/2026
Txn Date Value Date Description Debit Credit Balance
10-06-2026 10-06-2026 DIRECT DR   0099999999999 OF Mr. RAVI
KUMAR AT 01234 SOME BRANCH
CITY
30,000.00 22,749.50
11-06-2026 11-06-2026 POS ATM PURCH   OTHPG
555555555555SOMEDIGITALSERVICES
Ahmedabad
5.00 22,744.50
15-06-2026 15-06-2026 WDL TFR
UPI/DR/666666
666666/RAVI KUM/ICIC/ravi.kumar/UPI   0011111111111 AT 01234
SOME BRANCH CITY
1,000.00 21,744.50
20-06-2026 20-06-2026 WDL TFR   UPI/DR/777777777777/CAFE/INDB/cafe-
0001/UPIInte   0011111111111 AT 01234
**This is computer generated statement and does not require a signature.**
Statement of Mr. RAVI  KUMAR (A/c-xxxxxxxxxxxxxx456) between 01/06/2026 to 28/11/2026
Txn Date Value Date Description Debit Credit Balance
SOME BRANCH CITY
199.00 21,545.50
22-06-2026 22-06-2026 DEP TFR   UPI/CR/888888888888/FRIEND
NA/YESB/friend@ok/UPI   0011111111111 AT
01234 SOME BRANCH CITY
500.00 22,045.50
********* End of Statement **********
**This is computer generated statement and does not require a signature.**`;

// The same kind of rows as a PDF reader that orders text by position gives them (PdfBox on the phone): each row's
// amounts sit on the line they're level with, so they can come before the rest of its description.
export const SBI_STATEMENT_BY_POSITION = `Statement of Mr. RAVI  KUMAR (A/c-xxxxxxxxxxxxxx456) between 01/06/2026 to 28/11/2026
Txn Date Value Date Description Debit Credit Balance
01-06-2026 01-06-2026 WDL TFR 120.00 5,000.00
UPI/DR/111111111111/SHOPKEEP/PUNB/s
hopkeeper/UPI   0011111111111 AT 01234
SOME BRANCH CITY
02-06-2026 02-06-2026 WDL TFR   UPI/DR/222222222222/ZOMATO/HDFC/pay 250.50 4,749.50
zomato@/UPI   0011111111111 AT 01234
SOME BRANCH CITY
03-06-2026 03-06-2026 WDL TFR   UPI/DR/333333333333/A B C 99.00 4,650.50
FOODS/YESB/abcfoods/UPI   0011111111111 AT 01234
**This is computer generated statement and does not require a signature.**
Statement of Mr. RAVI  KUMAR (A/c-xxxxxxxxxxxxxx456) between 01/06/2026 to 28/11/2026
Txn Date Value Date Description Debit Credit Balance
SOME BRANCH CITY
04-06-2026 04-06-2026 WDL TFR   UPI/DR/444444444444/MOHAN ST 50.00 4,600.50
0011111111111 AT 01234 SOME BRANCH CITY
05-06-2026 05-06-2026 WDL TFR   UPI/DR/555555555555/NO AMOUNT/HDFC/x/UPI
06-06-2026 06-06-2026 WDL TFR   UPI/DR/666666666666/
TEA STAL/PYTM/q111222333@/UPI 10.00 4,590.50
********* End of Statement **********`;
