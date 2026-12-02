using HomeRun.Models;
using HomeRun.Services;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Options;

namespace HomeRun.Pages
{
    /// <summary>
    /// Page model for the history page.
    /// </summary>
    /// <param name="history">The history service.</param>
    /// <param name="profile">The profile settings, for the height used in BMI.</param>
    public class HistoryModel(HistoryService history, IOptions<ProfileOptions> profile) : PageModel
    {
        /// <summary>
        /// Every recorded day, newest first.
        /// </summary>
        public List<HistoryDay> Days { get; set; } = [];

        /// <summary>
        /// Today's date, whose unfinished items are still pending.
        /// </summary>
        public DateOnly Today { get; set; }

        /// <summary>
        /// The current streak of complete days.
        /// </summary>
        public int Streak { get; set; }

        /// <summary>
        /// The longest streak of complete days.
        /// </summary>
        public int BestStreak { get; set; }

        /// <summary>
        /// Works out the BMI for a weight, or null if no height is set in the profile.
        /// </summary>
        /// <param name="kilograms">The weight in kilograms.</param>
        public decimal? GetBmi(decimal kilograms)
        {
            return profile.Value.GetBmi(kilograms);
        }

        /// <summary>
        /// Loads the history and streaks.
        /// </summary>
        public async Task OnGetAsync()
        {
            Today = DateOnly.FromDateTime(DateTime.Now);
            List<HistoryDay> days = await history.GetDaysAsync(Today);
            Streak = HistoryService.GetStreak(days);
            BestStreak = HistoryService.GetBestStreak(days);
            days.Reverse();
            Days = days;
        }
    }
}