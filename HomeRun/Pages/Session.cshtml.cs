using HomeRun.Data;
using HomeRun.Models;
using HomeRun.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace HomeRun.Pages
{
    /// <summary>
    /// Page model for the session runner.
    /// </summary>
    /// <param name="planService">The plan service.</param>
    /// <param name="options">The runner options.</param>
    /// <param name="db">The database context.</param>
    public class SessionModel(PlanService planService, IOptions<RunnerOptions> options, AppDbContext db) : PageModel
    {
        /// <summary>
        /// The JSON options used to send the steps to the runner.
        /// </summary>
        private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) } };

        /// <summary>
        /// The workout being run, with progression applied.
        /// </summary>
        public Workout Workout { get; set; } = new Workout();

        /// <summary>
        /// The session steps as JSON.
        /// </summary>
        public string StepsJson { get; set; } = "[]";

        /// <summary>
        /// The estimated total time for the session in minutes, counting timed steps and a rough time for each rep.
        /// </summary>
        public int EstimatedMinutes { get; set; }

        /// <summary>
        /// Builds the steps for the requested workout.
        /// </summary>
        /// <param name="id">The workout or stretching ID.</param>
        public IActionResult OnGet(string id)
        {
            Workout? workout = planService.GetWorkoutById(id, DateOnly.FromDateTime(DateTime.Now));
            if (workout == null || workout.Type is WorkoutType.Tick or WorkoutType.Rest)
            {
                return NotFound();
            }
            Workout = workout;
            List<SessionStep> steps = workout.BuildSteps(options.Value.TransitionSeconds);
            StepsJson = JsonSerializer.Serialize(steps, JsonOptions);
            EstimatedMinutes = Math.Max(1, (int)Math.Round(steps.Sum(x => x.Seconds + x.EstimatedSeconds) / 60.0));
            return Page();
        }

        /// <summary>
        /// Ticks the session off for today once it has been completed, if it is on today's checklist.
        /// </summary>
        /// <param name="id">The workout or stretching ID.</param>
        public async Task<IActionResult> OnPostCompleteAsync(string id)
        {
            DateOnly today = DateOnly.FromDateTime(DateTime.Now);
            string? workoutId = planService.GetWorkout(today)?.Id;
            bool onToday = id == planService.Plan.Stretching.Id || id == workoutId;
            if (onToday && !await db.Checklist.AnyAsync(x => x.Date == today && x.Item == id))
            {
                db.Checklist.Add(new ChecklistEntry { Date = today, Item = id });
                await db.SaveChangesAsync();
            }
            return new JsonResult(new { ticked = onToday });
        }
    }
}