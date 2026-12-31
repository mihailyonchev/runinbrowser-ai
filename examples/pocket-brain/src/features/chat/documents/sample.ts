/** A made-up lease, so people can try documents without looking for a file of their own. */
const SAMPLE_TEXT = `RESIDENTIAL LEASE AGREEMENT (SAMPLE)

This is a fictional document for trying out Pocket Brain.

1. PARTIES AND PROPERTY
This lease is between Maple Court Homes ("Landlord") and Alex Sample ("Tenant") for Apartment 4B, 12 Example Street. The apartment has two bedrooms, one bathroom and a storage unit in the basement marked 4B. The Tenant may use the shared garden and the bicycle room.

2. TERM
The lease starts on February 1, 2027 and ends on January 31, 2028. If neither party gives notice, it continues month to month under the same conditions. The Tenant receives two sets of keys on the first day and must return both on the last day.

3. RENT
The monthly rent is $1,450, due on the 1st of each month by bank transfer. A payment that arrives after the 5th carries a late fee of $60. The Landlord may raise the rent once per year, by no more than 4%, with 60 days of written notice. No increase can take effect during the first twelve months.

4. SECURITY DEPOSIT
The Tenant pays a security deposit of $2,175 before moving in. The Landlord returns it within 21 days after the lease ends, minus the cost of damage beyond normal wear. Any deduction must come with an itemized list and receipts. The deposit cannot be used as the last month of rent.

5. UTILITIES
The rent includes water, heating and waste collection. The Tenant pays for electricity and internet and registers both in their own name within 7 days of moving in. If heating fails between October and April, the Landlord must arrange a repair within 24 hours.

6. PETS
One cat or one small dog under 12 kg is allowed with written approval. There is a one-time pet fee of $200, which is not refundable. Aquariums larger than 100 liters are not allowed because of the floor load. The Tenant is responsible for any noise or damage caused by a pet.

7. REPAIRS AND MAINTENANCE
The Tenant reports problems in writing as soon as they notice them. The Landlord fixes urgent problems, such as leaks or a broken lock, within 48 hours and everything else within 14 days. The Tenant replaces light bulbs and smoke detector batteries. Small repairs under $75 are paid by the Tenant.

8. CHANGES TO THE APARTMENT
The Tenant may paint walls in light colors and hang pictures. Drilling into bathroom tiles, replacing locks and removing built-in furniture need written permission. At the end of the lease the Landlord may ask the Tenant to restore the original wall color.

9. GUESTS AND SUBLETTING
Guests may stay up to 14 nights in a row. Longer stays need approval. The Tenant may sublet the apartment for up to 3 months per year with written approval, and stays responsible for the rent. Short-term holiday rentals are not allowed.

10. ENDING THE LEASE EARLY
The Tenant may end the lease early with 60 days of written notice and a fee equal to one month of rent. The fee does not apply if the Tenant finds a replacement the Landlord accepts, or if the Tenant moves more than 80 km away for work. The Landlord may end the lease with 30 days of notice if rent is more than 15 days late twice within six months.

11. ACCESS
The Landlord may enter the apartment for inspections or repairs with 24 hours of notice, between 9:00 and 18:00 on weekdays. No notice is needed in an emergency such as a fire or a flood.

12. HOUSE RULES
Quiet hours are from 22:00 to 7:00. Smoking is not allowed indoors or on the balcony. Bicycles belong in the bicycle room and not in the hallway. Each apartment has one parking space; a second one costs $80 per month if available.
`;

export function createSampleFile(): File {
  return new File([SAMPLE_TEXT], "sample-lease.txt", { type: "text/plain" });
}
