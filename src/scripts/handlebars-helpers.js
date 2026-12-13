/**
 * Register the string and collection helpers used by legacy Handlebars templates.
 * @module
 */

/** Register equality, ordering, logical, lowercase and logging helpers with Handlebars. */
export function registerHandlebarsHelpers() {
    Handlebars.registerHelper({
        eq: (v1, v2) => v1 === v2,
        ne: (v1, v2) => v1 !== v2,
        lt: (v1, v2) => v1 < v2,
        gt: (v1, v2) => v1 > v2,
        lte: (v1, v2) => v1 <= v2,
        gte: (v1, v2) => v1 >= v2,
        and() {
            return Array.prototype.every.call(arguments, Boolean);
        },
        or() {
            return Array.prototype.slice.call(arguments, 0, -1).some(Boolean);
        },

    });
    Handlebars.registerHelper("lowercase", function (str) {
        return str.toLowerCase();
    });




    Handlebars.registerHelper("log", function (log) {
        console.log(log);
    });

}
