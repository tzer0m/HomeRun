using HomeRun.Models;

namespace HomeRun.Services
{
    /// <summary>
    /// Personal settings from the Profile section of appsettings: height for BMI and the fasting window and targets.
    /// </summary>
    public class ProfileOptions
    {
        /// <summary>
        /// Height in centimetres, used to work out BMI, or null to hide BMI.
        /// </summary>
        public decimal? HeightCm { get; set; }

        /// <summary>
        /// The daily eating window and the weights for the fasting prompts.
        /// </summary>
        public FastingWindow Fasting { get; set; } = new FastingWindow();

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