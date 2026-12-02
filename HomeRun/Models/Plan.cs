namespace HomeRun.Models
{
    /// <summary>
    /// The full workout plan loaded from plan.json.
    /// </summary>
    public class Plan
    {
        /// <summary>
        /// The date week 1 begins.
        /// </summary>
        public DateOnly StartDate { get; set; }

        /// <summary>
        /// Height in centimetres, used to work out BMI, or null to hide BMI.
        /// </summary>
        public decimal? HeightCm { get; set; }

        /// <summary>
        /// The daily eating window.
        /// </summary>
        public FastingWindow Fasting { get; set; } = new FastingWindow();

        /// <summary>
        /// The daily stretching routine.
        /// </summary>
        public Workout Stretching { get; set; } = new Workout();

        /// <summary>
        /// The optional other exercise entry, which counts as the day's workout when entered.
        /// </summary>
        public Workout Other { get; set; } = new Workout();

        /// <summary>
        /// All available workouts.
        /// </summary>
        public List<Workout> Workouts { get; set; } = [];

        /// <summary>
        /// The workout for each day of the week.
        /// </summary>
        public List<ScheduleDay> Schedule { get; set; } = [];

        /// <summary>
        /// The progression for each week.
        /// </summary>
        public List<WeekProgression> Progression { get; set; } = [];

        /// <summary>
        /// Works out the BMI for a weight, or null if no height is set.
        /// </summary>
        /// <param name="kilograms">The weight in kilograms.</param>
        public decimal? GetBmi(decimal kilograms)
        {
            if (HeightCm is not > 0)
            {
                return null;
            }
            decimal metres = HeightCm.Value / 100;
            return Math.Round(kilograms / (metres * metres), 1);
        }
    }
}